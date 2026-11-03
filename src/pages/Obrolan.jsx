import React, { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { callSmith, signedUrl, getHealth } from '../api'
import { useLang, tr } from '../i18n'

function Rich({ text }) {
  const parts = []
  const files = []
  const clean = text.replace(/\[\[file:([^|\]]+)\|([^\]]+)\]\]/g, (_, p, n) => { files.push({ p, n }); return '' }).trim()
  const inline = (s) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') ? <strong key={i}>{x.slice(2, -2)}</strong> : x))
  clean.split(/\n{2,}/).forEach((block, i) => {
    const lines = block.split('\n')
    if (lines.every((l) => /^\s*[-•]\s/.test(l))) parts.push(<ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-•]\s/, ''))}</li>)}</ul>)
    else if (lines.every((l) => /^\s*\d+\.\s/.test(l))) parts.push(<ol key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+\.\s/, ''))}</li>)}</ol>)
    else if (/^#{1,3}\s/.test(block)) parts.push(<h4 key={i}>{block.replace(/^#+\s/, '')}</h4>)
    else parts.push(<p key={i}>{lines.map((l, j) => <React.Fragment key={j}>{j > 0 && <br />}{inline(l)}</React.Fragment>)}</p>)
  })
  return (
    <>
      {parts}
      {files.map((f) => (
        <button key={f.p} className="file" onClick={async () => window.open(await signedUrl('outputs', f.p), '_blank')}>
          ⬇ {f.n}
        </button>
      ))}
    </>
  )
}

function CopyBtn({ text }) {
  const { t } = useLang()
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.replace(/\[\[file:[^\]]+\]\]/g, '').trim())
      setDone(true); setTimeout(() => setDone(false), 1600)
    } catch {}
  }
  return <button className="copy" onClick={copy}>{done ? t('Tersalin') : t('Salin')}</button>
}

function greet() {
  const h = +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date())
  return tr(h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam')
}

export default function Obrolan({ profile, openId, onOpened }) {
  const { t } = useLang()
  const isClient = profile.role === 'client'
  const [convs, setConvs] = useState([])
  const [current, setCurrent] = useState(null)
  const [msgs, setMsgs] = useState([])
  const [status, setStatus] = useState({ status: 'idle' })
  const [text, setText] = useState('')
  const [list, setList] = useState(false)
  const [err, setErr] = useState('')
  const [ready, setReady] = useState(true)
  useEffect(() => { getHealth().then((h) => setReady(!h || (h.server && h.ai))) }, [])
  const endRef = useRef(null)

  const loadConvs = async () => {
    const { data } = await supabase.from('conversations').select('*').order('updated_at', { ascending: false }).limit(50)
    setConvs(data || [])
    return data || []
  }
  useEffect(() => { loadConvs().then((d) => { if (!openId && d[0]) setCurrent(d[0].id) }) }, [])
  useEffect(() => { if (openId) { loadConvs().then(() => setCurrent(openId)); onOpened?.() } }, [openId])

  const loadMsgs = async (id) => {
    const [{ data: m }, { data: c }] = await Promise.all([
      supabase.from('messages').select('*').eq('conversation_id', id).order('created_at'),
      supabase.from('conversations').select('status,status_note').eq('id', id).single(),
    ])
    setMsgs(m || []); setStatus(c || { status: 'idle' })
  }
  useEffect(() => { if (current) loadMsgs(current) }, [current])
  useEffect(() => {
    if (!current || status.status !== 'working') return
    const started = Date.now()
    const iv = setInterval(async () => {
      await loadMsgs(current)
      // fungsi latar Netlify berhenti paling lama 15 menit; lewat dari itu dianggap gagal
      if (Date.now() - started > 16 * 60 * 1000) {
        const note = 'Smith tidak merespons. Silakan kirim ulang pesan Anda.'
        await supabase.from('conversations').update({ status: 'error', status_note: note }).eq('id', current)
        setStatus({ status: 'error', status_note: note })
      }
    }, 3000)
    return () => clearInterval(iv)
  }, [current, status.status])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, status.status])

  async function newConv() {
    const { data } = await supabase.from('conversations')
      .insert({ user_id: profile.id, audience: isClient ? 'client' : 'internal' }).select().single()
    await loadConvs(); setCurrent(data.id); setList(false)
  }

  async function send(e) {
    e?.preventDefault()
    const content = text.trim()
    if (!content || status.status === 'working') return
    const h = await getHealth()
    if (h && (!h.server || !h.ai)) {
      setErr(isClient ? t('Smith sedang tidak tersedia. Silakan hubungi kantor kami secara langsung.') : t('Smith belum aktif karena konfigurasi server belum lengkap. Lihat Status sistem di Beranda atau Kantor.'))
      return
    }
    setErr(''); setText('')
    let id = current
    if (!id) {
      const { data } = await supabase.from('conversations').insert({ user_id: profile.id, audience: isClient ? 'client' : 'internal' }).select().single()
      id = data.id; setCurrent(id)
    }
    await supabase.from('messages').insert({ conversation_id: id, role: 'user', content })
    await supabase.from('conversations').update({ status: 'working', status_note: 'Smith sedang mengerjakan…' }).eq('id', id)
    setStatus({ status: 'working', status_note: 'Smith sedang mengerjakan…' })
    await loadMsgs(id)
    try { await callSmith({ job: 'chat', conversation_id: id }) }
    catch (ex) { setErr(ex.message); await supabase.from('conversations').update({ status: 'error', status_note: ex.message }).eq('id', id); setStatus({ status: 'error', status_note: ex.message }) }
    loadConvs()
  }

  return (
    <section className="chat">
      <div className="chat-bar">
        {!isClient && <button className="link" onClick={() => setList(!list)}>{t('Riwayat')}</button>}
        <span className="chat-title">{convs.find((c) => c.id === current)?.title || t('Percakapan baru')}</span>
        <button className="link" onClick={newConv}>{t('Baru')}</button>
      </div>
      {list && (
        <ul className="conv-list">
          {convs.map((c) => (
            <li key={c.id}><button onClick={() => { setCurrent(c.id); setList(false) }} className={c.id === current ? 'on' : ''}>{c.title}</button></li>
          ))}
        </ul>
      )}
      <div className="stream">
        <div className="counsel">
          <div className="avatar" aria-hidden="true">S<i className={'dot' + (ready ? '' : ' off')} /></div>
          <div>
            <div className="cname">Smith</div>
            <div className="crole">{t('Asisten hukum digital · APR Lawyers')}</div>
            <div className={'cstat' + (ready ? '' : ' off')}><i className="dot sm" />{ready ? t('Tersedia sekarang') : t('Belum aktif')}</div>
          </div>
        </div>
        {!isClient && <div className="areas">{t('Perdata & PMH · Pidana & korupsi · Korporasi & kontrak · Kepailitan & PKPU · Mediasi')}</div>}
        {msgs.length === 0 && (
          <article className="msg assistant">
            <div className="who">Smith</div>
            {isClient ? (
              <p>{t('{g}. Saya Smith, asisten hukum digital APR Lawyers. Silakan ceritakan persoalan Anda; saya catat kronologinya dan teruskan ke advokat kami.', { g: greet() })}</p>
            ) : (
              <><p>{t('{g}, Pak. Smith di sini.', { g: greet() })}</p><p>{t('Berkas, perkara, dana, atau strategi, silakan langsung disampaikan. Saya dengarkan dulu, lalu saya kerjakan.')}</p></>
            )}
          </article>
        )}
        {msgs.map((m) => (
          <article key={m.id} className={'msg ' + m.role}>
            <div className="who">{m.role === 'user' ? t('Anda') : 'Smith'}</div>
            {m.role === 'assistant' ? <><Rich text={m.content} /><CopyBtn text={m.content} /></> : <p>{m.content}</p>}
          </article>
        ))}
        {status.status === 'working' && <div className="typing" role="status"><span /><span /><span /><em>{t(status.status_note || 'Smith sedang mengerjakan…')}</em></div>}
        {(status.status === 'error' || err) && <div className="error">{t('Terjadi kendala: ')}{t(status.status_note || err)}</div>}
        <div ref={endRef} />
      </div>
      <form className="composer" onSubmit={send}>
        <textarea rows={2} value={text} placeholder={t('Tulis pesan…')} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 800) send(e) }} />
        <button className="primary" disabled={status.status === 'working' || !text.trim()}>{t('Kirim')}</button>
      </form>
    </section>
  )
}

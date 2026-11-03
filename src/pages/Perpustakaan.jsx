import React, { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { callSmith, fmtDate } from '../api'
import { useLang } from '../i18n'

const TYPES = ['surat_penawaran', 'gugatan', 'jawaban', 'replik', 'duplik', 'kesimpulan', 'pledoi', 'perjanjian', 'perjanjian_perdamaian', 'somasi', 'skk', 'legal_opinion', 'lainnya']

export default function Perpustakaan() {
  const { t } = useLang()
  const [rows, setRows] = useState([])
  const [type, setType] = useState('gugatan')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null)
  const [msg, setMsg] = useState('')
  const [q, setQ] = useState('')

  const load = async () => {
    const { data } = await supabase.from('drafts').select('id,doc_type,title,style_notes,origin,created_at,content_text').order('created_at', { ascending: false })
    setRows(data || [])
  }
  useEffect(() => { load() }, [])

  async function upload(e) {
    setBusy(true); setMsg('')
    for (const f of [...e.target.files]) {
      try {
        let content = ''
        if (f.name.toLowerCase().endsWith('.docx')) {
          const mammoth = (await import('mammoth')).default
          content = (await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value
        }
        else if (/\.(txt|md)$/i.test(f.name)) content = await f.text()
        else { setMsg(f.name + ': ' + t('hanya .docx, .txt, .md. Untuk PDF, ekspor ke Word dulu.')); continue }
        const { data, error } = await supabase.from('drafts').insert({ doc_type: type, title: f.name.replace(/\.[^.]+$/, ''), content_text: content, origin: 'upload' }).select().single()
        if (error) throw error
        callSmith({ job: 'learn_draft', draft_id: data.id }).catch(() => {})
      } catch (ex) { setMsg(f.name + ': ' + ex.message) }
    }
    e.target.value = ''
    setBusy(false); load()
  }

  async function remove(id) {
    if (!confirm(t('Hapus draft ini dari perpustakaan?'))) return
    await supabase.from('drafts').delete().eq('id', id); setOpen(null); load()
  }

  const shown = rows.filter((r) => (r.title + r.doc_type).toLowerCase().includes(q.toLowerCase()))

  return (
    <section className="page">
      <h2>{t('Perpustakaan draft')}</h2>
      <p className="muted">{t('Setiap draft yang diunggah dipelajari Smith untuk meniru gaya kantor. Draft buatan Smith otomatis ikut tersimpan.')}</p>
      <div className="row">
        <select value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((x) => <option key={x} value={x}>{t(x)}</option>)}</select>
        <label className="upload inline">{busy ? t('Memproses…') : t('Unggah draft')}<input type="file" multiple hidden accept=".docx,.txt,.md" onChange={upload} disabled={busy} /></label>
      </div>
      {msg && <p className="error">{msg}</p>}
      <input placeholder={t('Cari judul atau jenis…')} value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.map((r) => (
        <div key={r.id} className="card">
          <button className="card-head" onClick={() => setOpen(open === r.id ? null : r.id)}>
            <strong>{r.title}</strong>
            <span className="muted small">{t(r.doc_type)} · {r.origin === 'smith' ? t('buatan Smith') : t('unggahan')} · {fmtDate(r.created_at)}</span>
          </button>
          {open === r.id && (
            <>
              {r.style_notes ? <p className="brief"><strong>{t('Catatan gaya: ')}</strong>{r.style_notes}</p> : <p className="muted small">{t('Catatan gaya sedang disusun Smith…')}</p>}
              <pre className="doc">{r.content_text.slice(0, 6000)}{r.content_text.length > 6000 ? '\n…' : ''}</pre>
              <button className="link danger" onClick={() => remove(r.id)}>{t('Hapus')}</button>
            </>
          )}
        </div>
      ))}
    </section>
  )
}

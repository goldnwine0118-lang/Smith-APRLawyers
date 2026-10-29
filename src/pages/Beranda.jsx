import React, { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { fmtDate, rp, today } from '../api'
import { useLang, tr } from '../i18n'
import { Persetujuan } from './Laporan'
import StatusSistem from './Status'

function greet() {
  const h = +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date())
  return tr(h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam')
}

const dayDiff = (d) => Math.round((new Date(d + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000)

// Beranda staf: agenda sidang, saldo dana, tagihan, progres terbaru, dan persetujuan (owner).
export default function Beranda({ profile, onOpenMatter, onChat }) {
  const { t, lang } = useLang()
  const [d, setD] = useState(null)

  const load = async () => {
    const [{ data: matters }, { data: funds }, { data: pays }, { data: prog }] = await Promise.all([
      supabase.from('matters').select('id,title,client_name,status,stage,next_event_date,next_event_note'),
      supabase.from('matter_funds').select('matter_id,entry_type,amount'),
      supabase.from('payments').select('id,amount,status,matter_id').eq('status', 'pending'),
      supabase.from('matter_progress').select('id,title,event_date,stage,matter_id,created_at,matters(title)').order('created_at', { ascending: false }).limit(6),
    ])
    const bal = {}
    ;(funds || []).forEach((f) => { bal[f.matter_id] = (bal[f.matter_id] || 0) + (f.entry_type === 'titipan' ? 1 : -1) * Number(f.amount) })
    const ms = matters || []
    const active = ms.filter((m) => m.status !== 'selesai')
    const agenda = active.filter((m) => m.next_event_date && dayDiff(m.next_event_date) >= -30)
      .sort((a, b) => a.next_event_date.localeCompare(b.next_event_date))
    setD({
      active: active.length,
      soon: agenda.filter((m) => { const x = dayDiff(m.next_event_date); return x >= 0 && x <= 14 }).length,
      total: Object.values(bal).reduce((a, b) => a + b, 0),
      negative: ms.filter((m) => (bal[m.id] || 0) < 0),
      pending: pays || [],
      agenda: agenda.slice(0, 8),
      prog: prog || [],
      byId: Object.fromEntries(ms.map((m) => [m.id, m])),
    })
  }
  useEffect(() => { load() }, [])

  const first = (profile.full_name || '').split(/\s+/)[0]
  const dateLine = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'full' }).format(new Date())
  const when = (date) => {
    const x = dayDiff(date)
    if (x < 0) return { label: t('lewat {n} hari', { n: -x }), cls: 'late' }
    if (x === 0) return { label: t('hari ini'), cls: 'today' }
    if (x === 1) return { label: t('besok'), cls: 'soon' }
    return { label: t('{n} hari lagi', { n: x }), cls: x <= 7 ? 'soon' : '' }
  }

  return (
    <section className="page home">
      <p className="eyebrow">{dateLine}</p>
      <h2>{greet()}{first ? ', ' + first : ''}.</h2>
      <button className="ask" onClick={onChat}>{t('Tanyakan sesuatu kepada Smith…')}</button>

      {!d ? <p className="muted">{t('Memuat…')}</p> : (
        <>
          <div className="kpis">
            <div><span>{t('Kasus aktif')}</span><strong>{d.active}</strong></div>
            <div><span>{t('Agenda 14 hari')}</span><strong>{d.soon}</strong></div>
            <div><span>{t('Saldo dana seluruh perkara')}</span><strong className={d.total < 0 ? 'neg' : ''}>{rp(d.total)}</strong></div>
            <div><span>{t('Tagihan menunggu')}</span><strong>{d.pending.length}</strong>{d.pending.length > 0 && <em>{rp(d.pending.reduce((a, p) => a + Number(p.amount), 0))}</em>}</div>
          </div>

          {profile.role === 'owner' && <StatusSistem />}
          {profile.role === 'owner' && <Persetujuan />}

          {d.negative.length > 0 && (
            <div className="alert">
              <strong>{t('Saldo minus')}</strong>
              {d.negative.map((m) => <button key={m.id} className="link" onClick={() => onOpenMatter(m.id, 'dana')}>{m.title}</button>)}
            </div>
          )}

          <div className="home-grid">
            <div>
              <h3>{t('Agenda sidang & kegiatan')}</h3>
              {!d.agenda.length && <p className="muted small">{t('Belum ada agenda. Isi “Agenda berikutnya” di ringkasan kasus.')}</p>}
              <ul className="agenda">
                {d.agenda.map((m) => {
                  const w = when(m.next_event_date)
                  return (
                    <li key={m.id}>
                      <button onClick={() => onOpenMatter(m.id)}>
                        <span className="agenda-date"><b>{fmtDate(m.next_event_date)}</b><i className={w.cls}>{w.label}</i></span>
                        <span className="agenda-body"><strong>{m.next_event_note || t('Agenda berikutnya')}</strong><span className="small muted">{m.title}{m.client_name ? ' · ' + m.client_name : ''}</span></span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
            <div>
              <h3>{t('Progres terbaru')}</h3>
              {!d.prog.length && <p className="muted small">{t('Belum ada catatan progres.')}</p>}
              <ol className="timeline compact">
                {d.prog.map((p) => (
                  <li key={p.id}>
                    <div className="small muted">{fmtDate(p.event_date)}{p.stage ? ' · ' + p.stage : ''}</div>
                    <button className="plainlink" onClick={() => onOpenMatter(p.matter_id, 'progres')}><strong>{p.title}</strong></button>
                    <div className="small muted">{p.matters?.title}</div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

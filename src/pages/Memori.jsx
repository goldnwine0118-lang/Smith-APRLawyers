import React, { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { callSmith, fmtDate } from '../api'

const CATS = ['all', 'preferensi_atasan', 'gaya_tulisan', 'peraturan', 'yurisprudensi', 'doktrin', 'strategi', 'praktik', 'pembelajaran']

export default function Memori({ profile }) {
  const owner = profile.role === 'owner'
  const [rows, setRows] = useState([])
  const [log, setLog] = useState([])
  const [cat, setCat] = useState('all')
  const [topic, setTopic] = useState('')
  const [add, setAdd] = useState(null)
  const [open, setOpen] = useState(null)
  const [msg, setMsg] = useState('')

  const load = async () => {
    const [{ data: k }, { data: l }] = await Promise.all([
      supabase.from('knowledge').select('*').order('created_at', { ascending: false }).limit(300),
      supabase.from('learning_log').select('*').order('created_at', { ascending: false }).limit(15),
    ])
    setRows(k || []); setLog(l || [])
  }
  useEffect(() => { load() }, [])

  const toggle = async (r) => { await supabase.from('knowledge').update({ verified: !r.verified }).eq('id', r.id); load() }
  const del = async (r) => { if (confirm('Hapus butir memori ini?')) { await supabase.from('knowledge').delete().eq('id', r.id); load() } }
  async function save(e) {
    e.preventDefault()
    await supabase.from('knowledge').insert({ ...add, source_tier: add.source_url ? 'secondary' : 'user', verified: !add.source_url, created_by: 'atasan' })
    setAdd(null); load()
  }
  async function learn() {
    if (!topic.trim()) return
    try { await callSmith({ job: 'learn', topic }); setMsg('Smith mulai belajar. Hasilnya muncul di log dalam beberapa menit.'); setTopic('') }
    catch (ex) { setMsg(ex.message) }
  }

  const shown = rows.filter((r) => cat === 'all' || r.category === cat)

  return (
    <section className="page">
      <h2>Memori Smith</h2>
      <p className="muted">Yang dipelajari Smith secara mandiri bertanda “belum terverifikasi” sampai Anda menyetujuinya. Sumber resmi diberi tanda khusus.</p>

      {owner && (
        <div className="row">
          <input placeholder="Suruh Smith mempelajari topik…" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <button className="primary" onClick={learn}>Pelajari</button>
        </div>
      )}
      {msg && <p className="note">{msg}</p>}

      <div className="chips">{CATS.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c === 'all' ? 'Semua' : c.replace('_', ' ')}</button>)}</div>
      <button className="link" onClick={() => setAdd({ category: 'preferensi_atasan', title: '', content: '' })}>+ Tambah catatan</button>

      {add && (
        <form className="stack card" onSubmit={save}>
          <select value={add.category} onChange={(e) => setAdd({ ...add, category: e.target.value })}>{CATS.slice(1).map((c) => <option key={c}>{c}</option>)}</select>
          <input placeholder="Judul" required onChange={(e) => setAdd({ ...add, title: e.target.value })} />
          <textarea rows={5} placeholder="Isi" required onChange={(e) => setAdd({ ...add, content: e.target.value })} />
          <input placeholder="Sumber (URL, opsional)" onChange={(e) => setAdd({ ...add, source_url: e.target.value })} />
          <div className="row"><button className="primary">Simpan</button><button type="button" className="link" onClick={() => setAdd(null)}>Batal</button></div>
        </form>
      )}

      {shown.map((r) => (
        <div key={r.id} className="card">
          <button className="card-head" onClick={() => setOpen(open === r.id ? null : r.id)}>
            <strong>{r.title}</strong>
            <span className="muted small">
              {r.category} · {r.source_tier === 'official' ? 'sumber resmi' : r.source_tier} · {r.verified ? 'terverifikasi' : 'belum terverifikasi'} · {fmtDate(r.created_at)}
            </span>
          </button>
          {open === r.id && (
            <>
              <pre className="doc">{r.content}</pre>
              {r.source_url && <p className="small"><a href={r.source_url} target="_blank" rel="noreferrer">{r.source_url}</a></p>}
              <div className="row">
                <button className="link" onClick={() => toggle(r)}>{r.verified ? 'Cabut verifikasi' : 'Tandai terverifikasi'}</button>
                <button className="link danger" onClick={() => del(r)}>Hapus</button>
              </div>
            </>
          )}
        </div>
      ))}

      <h3>Log belajar mandiri</h3>
      {log.map((l) => (
        <div key={l.id} className="card">
          <strong>{l.topic}</strong> <span className="muted small">{fmtDate(l.created_at)}</span>
          <pre className="doc">{l.summary}</pre>
        </div>
      ))}
      {!log.length && <p className="muted">Belum ada. Pembelajaran harian berjalan otomatis setelah penjadwalan aktif.</p>}
    </section>
  )
}

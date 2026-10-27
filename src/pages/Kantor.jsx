import React, { useEffect, useState } from 'react'
import { supabase } from '../supabase'

const MEDIA = [
  ['/img/media-1.jpg', 'Memberi keterangan kepada awak media', 'Foto: Republika'],
  ['/img/media-2.jpg', 'Persidangan di Pengadilan Negeri', 'Foto: Republika'],
  ['/img/media-3.jpg', 'Mengajukan dokumen di ruang sidang', 'Foto: Tempo'],
  ['/img/media-4.jpg', 'Berdiskusi di sela persidangan', 'Foto: Republika'],
  ['/img/media-5.jpg', 'Keterangan pers seusai sidang', 'Dokumentasi'],
]

export default function Kantor({ profile }) {
  const owner = profile.role === 'owner'
  const [firm, setFirm] = useState(null)
  const [lawyers, setLawyers] = useState([])
  const [users, setUsers] = useState([])
  const [msg, setMsg] = useState('')

  const load = async () => {
    const [{ data: f }, { data: l }, { data: u }] = await Promise.all([
      supabase.from('firm_profile').select('*').eq('id', 1).single(),
      supabase.from('lawyers').select('*').order('sort').order('full_name'),
      owner ? supabase.from('profiles').select('*').order('created_at') : { data: [] },
    ])
    setFirm(f); setLawyers(l || []); setUsers(u || [])
  }
  useEffect(() => { load() }, [])

  async function saveFirm(e) {
    e.preventDefault()
    const { error } = await supabase.from('firm_profile').update({
      name: firm.name, tagline: firm.tagline, addresses: firm.addresses, phones: firm.phones,
      email: firm.email, website: firm.website, bank_info: firm.bank_info, letterhead_notes: firm.letterhead_notes,
      updated_at: new Date().toISOString(),
    }).eq('id', 1)
    setMsg(error ? error.message : 'Profil kantor tersimpan.')
  }
  const setAddr = (i, text) => setFirm({ ...firm, addresses: firm.addresses.map((a, j) => (j === i ? { ...a, text } : a)) })

  const patchLawyer = async (id, patch) => { await supabase.from('lawyers').update(patch).eq('id', id); load() }
  async function sign(l, file) {
    if (!file) return
    const ext = file.name.split('.').pop().toLowerCase()
    const path = `${l.id}.${ext}`
    const { error } = await supabase.storage.from('signatures').upload(path, file, { upsert: true, contentType: file.type })
    if (error) return setMsg(error.message)
    await patchLawyer(l.id, { signature_path: path })
    setMsg('Tanda tangan tersimpan. Aktifkan izin pemakaian bila memang diperbolehkan.')
  }
  const setRole = async (u, role) => { await supabase.from('profiles').update({ role }).eq('id', u.id); load() }

  if (!firm) return <section className="page"><p className="muted">Memuat…</p></section>

  return (
    <section className="page">
      <figure className="feature">
        <img src="/img/kantor.jpg" alt="Tim APR Lawyers dalam rapat" />
        <figcaption><span className="eyebrow">APR Lawyers · Counsellors at Law</span><h2>Kantor</h2></figcaption>
      </figure>
      <form className="stack" onSubmit={saveFirm}>
        <label>Nama<input value={firm.name || ''} disabled={!owner} onChange={(e) => setFirm({ ...firm, name: e.target.value })} /></label>
        <label>Tagline<input value={firm.tagline || ''} disabled={!owner} onChange={(e) => setFirm({ ...firm, tagline: e.target.value })} /></label>
        {(firm.addresses || []).map((a, i) => (
          <label key={i}>{a.label}<textarea rows={3} value={a.text} disabled={!owner} onChange={(e) => setAddr(i, e.target.value)} /></label>
        ))}
        <label>Telepon (pisahkan dengan koma)
          <input value={(firm.phones || []).join(', ')} disabled={!owner} onChange={(e) => setFirm({ ...firm, phones: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
        </label>
        <label>Email<input value={firm.email || ''} disabled={!owner} onChange={(e) => setFirm({ ...firm, email: e.target.value })} /></label>
        <label>Website<input value={firm.website || ''} disabled={!owner} onChange={(e) => setFirm({ ...firm, website: e.target.value })} /></label>
        <label>Rekening kantor (untuk surat penawaran)
          <textarea rows={3} value={firm.bank_info || ''} disabled={!owner} onChange={(e) => setFirm({ ...firm, bank_info: e.target.value })} />
        </label>
        <label>Catatan kop surat<textarea rows={4} value={firm.letterhead_notes || ''} disabled={!owner} onChange={(e) => setFirm({ ...firm, letterhead_notes: e.target.value })} /></label>
        {owner && <button className="primary">Simpan profil</button>}
      </form>
      {msg && <p className="note">{msg}</p>}

      <h3>Advokat</h3>
      {lawyers.map((l) => (
        <div key={l.id} className="card">
          <strong>{l.full_name}{l.title ? ', ' + l.title : ''}</strong>
          <span className="muted small"> {l.position} {l.active ? '' : '· nonaktif'}</span>
          {l.note && <p className="muted small">{l.note}</p>}
          {owner && (
            <div className="stack">
              <label className="check"><input type="checkbox" checked={l.active} onChange={(e) => patchLawyer(l.id, { active: e.target.checked })} /> Aktif di kantor</label>
              <label className="upload inline">{l.signature_path ? 'Ganti tanda tangan' : 'Unggah tanda tangan'}<input hidden type="file" accept="image/*" onChange={(e) => sign(l, e.target.files[0])} /></label>
              {l.signature_path && (
                <label className="check"><input type="checkbox" checked={l.signature_allowed} onChange={(e) => patchLawyer(l.id, { signature_allowed: e.target.checked })} /> Izinkan Smith memasang tanda tangan bila diminta per dokumen</label>
              )}
            </div>
          )}
        </div>
      ))}

      <h3>Sorotan media</h3>
      <div className="gallery">
        {MEDIA.map(([src, alt, credit]) => (
          <figure key={src}><img src={src} alt={alt} loading="lazy" /><figcaption>{alt}<span>{credit}</span></figcaption></figure>
        ))}
      </div>

      {owner && (
        <>
          <h3>Pengguna</h3>
          <p className="muted small">Pendaftar baru otomatis berstatus klien. Naikkan ke lawyer/staf bila itu tim Anda.</p>
          {users.map((u) => (
            <div key={u.id} className="row between card">
              <span>{u.full_name}</span>
              <select value={u.role} disabled={u.id === profile.id} onChange={(e) => setRole(u, e.target.value)}>
                {['owner', 'lawyer', 'staff', 'client'].map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
          ))}
        </>
      )}
    </section>
  )
}

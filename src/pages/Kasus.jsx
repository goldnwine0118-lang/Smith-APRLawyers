import React, { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { callSmith, fmtDate, rp, today, signedUrl, parseRp } from '../api'

const AREAS = ['Litigasi perdata / PMH', 'Pidana', 'Korupsi', 'Korporasi & kontrak', 'Kepailitan / PKPU', 'Penagihan', 'Mediasi', 'Lainnya']
const STATUSES = ['baru', 'berjalan', 'menunggu putusan', 'upaya hukum', 'eksekusi', 'selesai']
const CATS = ['panjar perkara', 'materai', 'transportasi', 'akomodasi', 'saksi/ahli', 'legalisir', 'fotokopi/cetak', 'honorarium advokat', 'operasional tim pengamanan', 'konsumsi tim', 'biaya mediasi pengadilan', 'biaya mediasi di luar pengadilan', 'biaya pengiriman/kurir', 'biaya panggilan sidang/delegasi', 'biaya eksekusi', 'biaya pendaftaran gugatan/laporan', 'biaya penerjemah tersumpah', 'biaya notaris/PPAT', 'biaya survei/investigasi/penelusuran aset', 'biaya konsultan/ahli lain', 'komunikasi (pulsa/internet)', 'sewa ruang/lokasi', 'pajak/PNBP', 'lainnya']
const CAT_MANUAL = '__manual__'
const num = (v) => parseRp(v)

function Ringkasan({ m, reload }) {
  const [f, setF] = useState(m)
  const [msg, setMsg] = useState('')
  useEffect(() => setF(m), [m.id])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function save(e) {
    e.preventDefault()
    const patch = {
      title: f.title, client_name: f.client_name, opposing_party: f.opposing_party, case_number: f.case_number, court: f.court,
      practice_area: f.practice_area, stage: f.stage, status: f.status, goal: f.goal, outcome: f.outcome,
      case_value: num(f.case_value), win_value: num(f.win_value),
      next_event_date: f.next_event_date || null, next_event_note: f.next_event_note, brief: f.brief,
    }
    const { error } = await supabase.from('matters').update(patch).eq('id', m.id)
    setMsg(error ? error.message : 'Tersimpan.'); reload()
  }
  return (
    <form className="stack" onSubmit={save}>
      <label>Nama perkara<input value={f.title || ''} onChange={set('title')} /></label>
      <div className="grid2">
        <label>Klien<input value={f.client_name || ''} onChange={set('client_name')} /></label>
        <label>Pihak lawan<input value={f.opposing_party || ''} onChange={set('opposing_party')} /></label>
        <label>No. perkara<input value={f.case_number || ''} onChange={set('case_number')} /></label>
        <label>Pengadilan / instansi<input value={f.court || ''} onChange={set('court')} /></label>
        <label>Bidang<select value={f.practice_area || ''} onChange={set('practice_area')}><option value="">-</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label>Status<select value={f.status || 'baru'} onChange={set('status')}>{STATUSES.map((a) => <option key={a}>{a}</option>)}</select></label>
      </div>
      <label>Tahap saat ini<input placeholder="mis. Pembuktian saksi" value={f.stage || ''} onChange={set('stage')} /></label>
      <label>Goal perkara<textarea rows={3} placeholder="Apa yang ingin dicapai" value={f.goal || ''} onChange={set('goal')} /></label>
      <div className="grid2">
        <label>Nilai perkara (Rp)<input inputMode="numeric" value={f.case_value ?? ''} onChange={set('case_value')} /></label>
        <label>Nilai kemenangan / perolehan (Rp)<input inputMode="numeric" value={f.win_value ?? ''} onChange={set('win_value')} /></label>
        <label>Agenda berikutnya<input type="date" value={f.next_event_date || ''} onChange={set('next_event_date')} /></label>
        <label>Keterangan agenda<input value={f.next_event_note || ''} onChange={set('next_event_note')} /></label>
      </div>
      <label>Hasil akhir<input placeholder="mis. Gugatan dikabulkan sebagian" value={f.outcome || ''} onChange={set('outcome')} /></label>
      <label>Arahan untuk Smith<textarea rows={3} value={f.brief || ''} onChange={set('brief')} /></label>
      <button className="primary">Simpan</button>
      {msg && <p className="note">{msg}</p>}
    </form>
  )
}

function Progres({ m, reload }) {
  const [rows, setRows] = useState([])
  const [form, setForm] = useState({ event_date: today(), title: '', note: '', stage: '' })
  const load = async () => {
    const { data } = await supabase.from('matter_progress').select('*').eq('matter_id', m.id).order('event_date', { ascending: false }).order('created_at', { ascending: false })
    setRows(data || [])
  }
  useEffect(() => { load() }, [m.id])
  async function add(e) {
    e.preventDefault()
    await supabase.from('matter_progress').insert({ matter_id: m.id, event_date: form.event_date, title: form.title, note: form.note || null, stage: form.stage || null, created_by: 'atasan' })
    if (form.stage) await supabase.from('matters').update({ stage: form.stage }).eq('id', m.id)
    setForm({ event_date: today(), title: '', note: '', stage: '' }); load(); reload()
  }
  const del = async (id) => { if (confirm('Hapus catatan ini?')) { await supabase.from('matter_progress').delete().eq('id', id); load() } }
  return (
    <>
      <form className="stack card" onSubmit={add}>
        <div className="grid2">
          <label>Tanggal<input type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} required /></label>
          <label>Tahap baru (opsional)<input value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} /></label>
        </div>
        <input placeholder="Peristiwa (mis. Sidang pembuktian)" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea rows={2} placeholder="Catatan" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <button className="primary">Catat progres</button>
      </form>
      <ol className="timeline">
        {rows.map((r) => (
          <li key={r.id}>
            <div className="small muted">{fmtDate(r.event_date)}{r.stage ? ' · ' + r.stage : ''}</div>
            <strong>{r.title}</strong>
            {r.note && <p>{r.note}</p>}
            <button className="link danger small" onClick={() => del(r.id)}>Hapus</button>
          </li>
        ))}
        {!rows.length && <li className="muted">Belum ada catatan progres.</li>}
      </ol>
    </>
  )
}

function Dana({ m }) {
  const [rows, setRows] = useState([])
  const [form, setForm] = useState({ entry_type: 'pemakaian', entry_date: today(), amount: '', category: CATS[0], custom_category: '', description: '' })
  const load = async () => {
    const { data } = await supabase.from('matter_funds').select('*').eq('matter_id', m.id).order('entry_date', { ascending: false }).order('created_at', { ascending: false })
    setRows(data || [])
  }
  useEffect(() => { load() }, [m.id])
  const titipan = rows.filter((r) => r.entry_type === 'titipan').reduce((a, r) => a + Number(r.amount), 0)
  const pakai = rows.filter((r) => r.entry_type === 'pemakaian').reduce((a, r) => a + Number(r.amount), 0)
  const per = {}
  rows.filter((r) => r.entry_type === 'pemakaian').forEach((r) => { per[r.category || 'lainnya'] = (per[r.category || 'lainnya'] || 0) + Number(r.amount) })
  async function add(e) {
    e.preventDefault()
    const amount = num(form.amount)
    if (!amount || amount <= 0) return
    const kategori = form.category === CAT_MANUAL ? form.custom_category.trim() : form.category
    if (form.entry_type === 'pemakaian' && !kategori) return
    await supabase.from('matter_funds').insert({ matter_id: m.id, entry_type: form.entry_type, entry_date: form.entry_date, amount, category: form.entry_type === 'pemakaian' ? kategori : 'titipan klien', description: form.description || null, created_by: 'atasan' })
    setForm({ ...form, amount: '', custom_category: '', description: '' }); load()
  }
  const del = async (id) => { if (confirm('Hapus catatan dana ini?')) { await supabase.from('matter_funds').delete().eq('id', id); load() } }
  return (
    <>
      <div className="stats">
        <div><span className="small muted">Titipan klien</span><strong>{rp(titipan)}</strong></div>
        <div><span className="small muted">Terpakai</span><strong>{rp(pakai)}</strong></div>
        <div className={titipan - pakai < 0 ? 'neg' : ''}><span className="small muted">Saldo</span><strong>{rp(titipan - pakai)}</strong></div>
      </div>
      {Object.keys(per).length > 0 && <p className="small muted">Pemakaian: {Object.entries(per).map(([k, v]) => `${k} ${rp(v)}`).join(' · ')}</p>}
      <form className="stack card" onSubmit={add}>
        <div className="grid2">
          <label>Jenis<select value={form.entry_type} onChange={(e) => setForm({ ...form, entry_type: e.target.value })}><option value="pemakaian">Pemakaian</option><option value="titipan">Titipan dari klien</option></select></label>
          <label>Tanggal<input type="date" value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} /></label>
          <label>Jumlah (Rp)<input inputMode="numeric" placeholder="mis. 1.500.000 atau 1,5 juta" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          {form.entry_type === 'pemakaian' && <label>Kategori<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}<option value={CAT_MANUAL}>Tulis jenis belanja sendiri…</option></select></label>}
          {form.entry_type === 'pemakaian' && form.category === CAT_MANUAL && <label>Jenis belanja<input required placeholder="mis. sewa mobil, biaya foto udara" value={form.custom_category} onChange={(e) => setForm({ ...form, custom_category: e.target.value })} /></label>}
        </div>
        <input placeholder="Keterangan (untuk apa)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button className="primary">Catat</button>
      </form>
      {rows.map((r) => (
        <div key={r.id} className="ledger">
          <div><strong className={r.entry_type === 'titipan' ? 'in' : 'out'}>{r.entry_type === 'titipan' ? '+' : '−'} {rp(r.amount)}</strong>
            <div className="small muted">{fmtDate(r.entry_date)} · {r.category || '-'}</div>
            {r.description && <div className="small">{r.description}</div>}</div>
          <button className="link danger small" onClick={() => del(r.id)}>Hapus</button>
        </div>
      ))}
      {!rows.length && <p className="muted">Belum ada catatan dana.</p>}
    </>
  )
}

function Berkas({ m, busy, setBusy, setMsg, analyze, outputs, view, setView, files, reload }) {
  async function upload(e) {
    const list = [...e.target.files]
    setBusy(true); setMsg('')
    for (const f of list) {
      const path = `${m.id}/${Date.now()}-${f.name.replace(/[^\w.\-]+/g, '_')}`
      const { error } = await supabase.storage.from('matter-files').upload(path, f, { contentType: f.type })
      if (error) { setMsg('Gagal mengunggah ' + f.name + ': ' + error.message); continue }
      await supabase.from('matter_files').insert({ matter_id: m.id, file_name: f.name, storage_path: path, mime: f.type })
    }
    e.target.value = ''
    setBusy(false); reload()
  }
  const openFile = async (f) => { try { window.open(await signedUrl('matter-files', f.storage_path), '_blank') } catch (ex) { setMsg(ex.message) } }
  const delFile = async (f) => {
    if (!confirm('Hapus berkas ' + f.file_name + '?')) return
    await supabase.storage.from('matter-files').remove([f.storage_path])
    await supabase.from('matter_files').delete().eq('id', f.id); reload()
  }
  return (
    <>
      <ul className="plain">
        {files.map((f) => (
          <li key={f.id} className="row between">
            <button className="link" onClick={() => openFile(f)}>{f.file_name}</button>
            <button className="link danger small" onClick={() => delFile(f)}>Hapus</button>
          </li>
        ))}
        {!files.length && <li className="muted">Belum ada berkas.</li>}
      </ul>
      <label className="upload">{busy ? 'Memproses…' : 'Unggah berkas (PDF, Word, gambar, teks)'}<input type="file" multiple hidden onChange={upload} disabled={busy} /></label>
      <button className="primary wide" onClick={analyze} disabled={busy}>Pelajari &amp; analisis kasus</button>
      <p className="muted small">Smith membaca semua berkas saat analisis. Hasilnya masuk ke obrolan dan tersimpan di bawah.</p>
      <h3>Hasil kerja Smith</h3>
      {outputs.map((o) => (
        <div key={o.id} className="card">
          <button className="card-head" onClick={() => setView(view === o.id ? null : o.id)}><strong>{o.title}</strong><span className="muted small">{o.kind} · {fmtDate(o.created_at)}</span></button>
          {view === o.id && <pre className="doc">{o.content}</pre>}
        </div>
      ))}
      {!outputs.length && <p className="muted">Belum ada hasil.</p>}
    </>
  )
}

export default function Kasus({ profile, onConversation }) {
  const [matters, setMatters] = useState([])
  const [sel, setSel] = useState(null)
  const [tab, setTab] = useState('ringkasan')
  const [form, setForm] = useState(null)
  const [files, setFiles] = useState([])
  const [outputs, setOutputs] = useState([])
  const [view, setView] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [bal, setBal] = useState({})

  const load = async () => {
    const [{ data }, { data: funds }] = await Promise.all([
      supabase.from('matters').select('*').order('created_at', { ascending: false }),
      supabase.from('matter_funds').select('matter_id,entry_type,amount'),
    ])
    const b = {}
    ;(funds || []).forEach((f) => { b[f.matter_id] = (b[f.matter_id] || 0) + (f.entry_type === 'titipan' ? 1 : -1) * Number(f.amount) })
    setBal(b); setMatters(data || [])
    return data || []
  }
  useEffect(() => { load() }, [])

  async function open(m, keepTab) {
    setSel(m); setView(null); if (!keepTab) setTab('ringkasan')
    const [{ data: f }, { data: o }] = await Promise.all([
      supabase.from('matter_files').select('*').eq('matter_id', m.id).order('created_at'),
      supabase.from('matter_outputs').select('*').eq('matter_id', m.id).order('created_at', { ascending: false }),
    ])
    setFiles(f || []); setOutputs(o || [])
  }
  const reload = async () => { const d = await load(); const cur = d.find((x) => x.id === sel.id); if (cur) open(cur, true) }

  async function create(e) {
    e.preventDefault()
    const { data, error } = await supabase.from('matters').insert({ ...form, created_by: profile.id, case_value: num(form.case_value) }).select().single()
    if (error) return setMsg(error.message)
    setForm(null); await load(); open(data)
  }

  async function analyze() {
    if (!files.length && !sel.brief) return setMsg('Unggah berkas atau isi arahan terlebih dahulu.')
    setBusy(true); setMsg('')
    const { data: conv } = await supabase.from('conversations')
      .insert({ user_id: profile.id, matter_id: sel.id, title: 'Kasus: ' + sel.title, status: 'working', status_note: 'Mempelajari berkas kasus…' }).select().single()
    const prompt = `Pelajari seluruh berkas kasus ini dengan teliti. Susun: (1) ringkasan fakta dan kronologi, (2) para pihak dan posisi hukum, (3) isu hukum dan dasar hukum (verifikasi ke sumber resmi), (4) analisis kekuatan dan kelemahan kami serta risiko, (5) strategi bertingkat termasuk pembacaan pola pikir lawan dan opsi penyelesaian/mediasi, (6) daftar bukti dan celah, (7) draft dokumen yang perlu segera disiapkan. Simpan tiap bagian ke kasus dengan save_matter_output. Bila berkas memuat nomor perkara, pengadilan, pihak lawan, atau nilai gugatan yang jelas, isi juga datanya lewat update_matter. Lalu beri saya ringkasan eksekutif dan tanyakan draft mana yang mau dibuat lebih dulu.${sel.brief ? '\n\nArahan saya: ' + sel.brief : ''}`
    await supabase.from('messages').insert({ conversation_id: conv.id, role: 'user', content: prompt })
    try { await callSmith({ job: 'analyze_matter', conversation_id: conv.id, matter_id: sel.id }) } catch (ex) { setMsg(ex.message) }
    setBusy(false)
    onConversation(conv.id)
  }

  if (form) {
    return (
      <section className="page">
        <h2>Kasus baru</h2>
        <form className="stack" onSubmit={create}>
          <input placeholder="Nama perkara (mis. Gugatan PT X vs PT Y)" required onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input placeholder="Nama klien" onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
          <input placeholder="Pihak lawan" onChange={(e) => setForm({ ...form, opposing_party: e.target.value })} />
          <select onChange={(e) => setForm({ ...form, practice_area: e.target.value })} defaultValue=""><option value="" disabled>Bidang</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
          <input inputMode="numeric" placeholder="Nilai perkara (Rp, opsional)" onChange={(e) => setForm({ ...form, case_value: e.target.value })} />
          <textarea rows={3} placeholder="Goal perkara (opsional)" onChange={(e) => setForm({ ...form, goal: e.target.value })} />
          <textarea rows={4} placeholder="Arahan awal untuk Smith (opsional)" onChange={(e) => setForm({ ...form, brief: e.target.value })} />
          <div className="row"><button className="primary">Simpan</button><button type="button" className="link" onClick={() => setForm(null)}>Batal</button></div>
        </form>
        {msg && <p className="error">{msg}</p>}
      </section>
    )
  }

  if (sel) {
    return (
      <section className="page">
        <button className="link" onClick={() => { setSel(null); load() }}>← Semua kasus</button>
        <h2>{sel.title}</h2>
        <p className="muted">{[sel.client_name, sel.case_number, sel.stage].filter(Boolean).join(' · ')}</p>
        <div className="subtabs">
          {[['ringkasan', 'Ringkasan'], ['progres', 'Progres'], ['dana', 'Dana'], ['berkas', 'Berkas']].map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {msg && <p className="error">{msg}</p>}
        {tab === 'ringkasan' && <Ringkasan m={sel} reload={reload} />}
        {tab === 'progres' && <Progres m={sel} reload={reload} />}
        {tab === 'dana' && <Dana m={sel} />}
        {tab === 'berkas' && <Berkas m={sel} busy={busy} setBusy={setBusy} setMsg={setMsg} analyze={analyze} outputs={outputs} view={view} setView={setView} files={files} reload={reload} />}
      </section>
    )
  }

  return (
    <section className="page">
      <div className="row between"><h2>Kasus</h2><button className="primary" onClick={() => setForm({})}>Kasus baru</button></div>
      <p className="muted small">Tanya Smith di Obrolan, mis. “Bagaimana progres perkara X dan sisa dananya?”</p>
      {matters.map((m) => (
        <button key={m.id} className="card row-card" onClick={() => open(m)}>
          <strong>{m.title}</strong>
          <span className="muted small">{[m.client_name, m.stage || m.status, m.case_value ? 'nilai ' + rp(m.case_value) : null].filter(Boolean).join(' · ')}</span>
          <span className="small">Saldo dana: <strong>{rp(bal[m.id] || 0)}</strong>{m.next_event_date ? ` · agenda ${fmtDate(m.next_event_date)}` : ''}</span>
        </button>
      ))}
      {!matters.length && <p className="muted">Belum ada kasus. Buat kasus, unggah berkasnya, lalu minta Smith mempelajarinya.</p>}
    </section>
  )
}

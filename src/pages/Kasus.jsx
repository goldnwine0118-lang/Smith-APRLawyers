import React, { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { callSmith, fmtDate, rp, today, signedUrl, parseRp } from '../api'
import { useLang, getLang } from '../i18n'
import { LaporanButton, TopUp } from './Laporan'

const AREAS = ['Litigasi perdata / PMH', 'Pidana', 'Korupsi', 'Korporasi & kontrak', 'Kepailitan / PKPU', 'Penagihan', 'Mediasi', 'Lainnya']
const STATUSES = ['baru', 'berjalan', 'menunggu putusan', 'upaya hukum', 'eksekusi', 'selesai']
const CATS = ['panjar perkara', 'materai', 'transportasi', 'akomodasi', 'saksi/ahli', 'legalisir', 'fotokopi/cetak', 'biaya operasional advokat', 'operasional tim pengamanan', 'konsumsi tim', 'biaya mediasi pengadilan', 'biaya mediasi di luar pengadilan', 'biaya pengiriman/kurir', 'biaya panggilan sidang/delegasi', 'biaya eksekusi', 'biaya pendaftaran gugatan/laporan', 'biaya penerjemah tersumpah', 'biaya notaris/PPAT', 'biaya survei/investigasi/penelusuran aset', 'biaya konsultan/ahli lain', 'pajak/PNBP', 'lainnya']
const CAT_MANUAL = '__manual__'
const num = (v) => parseRp(v)

function Ringkasan({ m, reload }) {
  const { t } = useLang()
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
    setMsg(error ? error.message : t('Tersimpan.')); reload()
  }
  return (
    <form className="stack" onSubmit={save}>
      <label>{t('Nama perkara')}<input value={f.title || ''} onChange={set('title')} /></label>
      <div className="grid2">
        <label>{t('Klien')}<input value={f.client_name || ''} onChange={set('client_name')} /></label>
        <label>{t('Pihak lawan')}<input value={f.opposing_party || ''} onChange={set('opposing_party')} /></label>
        <label>{t('No. perkara')}<input value={f.case_number || ''} onChange={set('case_number')} /></label>
        <label>{t('Pengadilan / instansi')}<input value={f.court || ''} onChange={set('court')} /></label>
        <label>{t('Bidang')}<select value={f.practice_area || ''} onChange={set('practice_area')}><option value="">-</option>{AREAS.map((a) => <option key={a} value={a}>{t(a)}</option>)}</select></label>
        <label>{t('Status')}<select value={f.status || 'baru'} onChange={set('status')}>{STATUSES.map((a) => <option key={a} value={a}>{t(a)}</option>)}</select></label>
      </div>
      <label>{t('Tahap saat ini')}<input placeholder={t('mis. Pembuktian saksi')} value={f.stage || ''} onChange={set('stage')} /></label>
      <label>{t('Goal perkara')}<textarea rows={3} placeholder={t('Apa yang ingin dicapai')} value={f.goal || ''} onChange={set('goal')} /></label>
      <div className="grid2">
        <label>{t('Nilai perkara (Rp)')}<input inputMode="numeric" value={f.case_value ?? ''} onChange={set('case_value')} /></label>
        <label>{t('Nilai kemenangan / perolehan (Rp)')}<input inputMode="numeric" value={f.win_value ?? ''} onChange={set('win_value')} /></label>
        <label>{t('Agenda berikutnya')}<input type="date" value={f.next_event_date || ''} onChange={set('next_event_date')} /></label>
        <label>{t('Keterangan agenda')}<input value={f.next_event_note || ''} onChange={set('next_event_note')} /></label>
      </div>
      <label>{t('Hasil akhir')}<input placeholder={t('mis. Gugatan dikabulkan sebagian')} value={f.outcome || ''} onChange={set('outcome')} /></label>
      <label>{t('Arahan untuk Smith')}<textarea rows={3} value={f.brief || ''} onChange={set('brief')} /></label>
      <button className="primary">{t('Simpan')}</button>
      {msg && <p className="note">{msg}</p>}
    </form>
  )
}

function Progres({ m, reload, profile }) {
  const { t } = useLang()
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
  const del = async (id) => { if (confirm(t('Hapus catatan ini?'))) { await supabase.from('matter_progress').delete().eq('id', id); load() } }
  return (
    <>
      <LaporanButton m={m} kind="progres" profile={profile} />
      <form className="stack card" onSubmit={add}>
        <div className="grid2">
          <label>{t('Tanggal')}<input type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} required /></label>
          <label>{t('Tahap baru (opsional)')}<input value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} /></label>
        </div>
        <input placeholder={t('Peristiwa (mis. Sidang pembuktian)')} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea rows={2} placeholder={t('Catatan')} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <button className="primary">{t('Catat progres')}</button>
      </form>
      <ol className="timeline">
        {rows.map((r) => (
          <li key={r.id}>
            <div className="small muted">{fmtDate(r.event_date)}{r.stage ? ' · ' + r.stage : ''}</div>
            <strong>{r.title}</strong>
            {r.note && <p>{r.note}</p>}
            {isOwner && <button className="link danger small" onClick={() => del(r.id)}>{t('Hapus')}</button>}
          </li>
        ))}
        {!rows.length && <li className="muted">{t('Belum ada catatan progres.')}</li>}
      </ol>
    </>
  )
}

function Dana({ m, profile }) {
  const { t } = useLang()
  const [rows, setRows] = useState([])
  const [props, setProps] = useState([])
  const [err, setErr] = useState('')
  const [form, setForm] = useState({ entry_type: 'pemakaian', entry_date: today(), amount: '', category: CATS[0], custom_category: '', description: '' })
  const load = async () => {
    const { data } = await supabase.from('matter_funds').select('*').eq('matter_id', m.id).order('entry_date', { ascending: false }).order('created_at', { ascending: false })
    setRows(data || [])
    const { data: pr } = await supabase.from('fund_proposals').select('*').eq('matter_id', m.id).eq('status', 'menunggu').order('created_at')
    setProps(pr || [])
  }
  useEffect(() => { load() }, [m.id])
  async function decide(id, approve) {
    setErr('')
    const { error } = await supabase.rpc('decide_fund_proposal', { p_id: id, p_approve: approve })
    if (error) setErr(error.message)
    load()
  }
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
  const isOwner = profile.role === 'owner'
  const del = async (id) => { if (confirm(t('Hapus catatan dana ini?'))) { const { error } = await supabase.from('matter_funds').delete().eq('id', id); if (error) setErr(error.message); load() } }
  return (
    <>
      <LaporanButton m={m} kind="dana" profile={profile} />
      <div className="stats">
        <div><span className="small muted">{t('Titipan klien')}</span><strong>{rp(titipan)}</strong></div>
        <div><span className="small muted">{t('Terpakai')}</span><strong>{rp(pakai)}</strong></div>
        <div className={titipan - pakai < 0 ? 'neg' : ''}><span className="small muted">{t('Saldo')}</span><strong>{rp(titipan - pakai)}</strong></div>
      </div>
      {Object.keys(per).length > 0 && <p className="small muted">{t('Pemakaian: ')}{Object.entries(per).map(([k, v]) => `${t(k)} ${rp(v)}`).join(' · ')}</p>}
      <TopUp m={m} onPaid={load} />
      {props.length > 0 && (
        <div className="card stack">
          <strong>{t('Usulan dari Smith (menunggu persetujuan)')}</strong>
          <p className="small muted">{t('Saldo baru berubah setelah usulan disetujui. Periksa jumlah dan keterangannya.')}</p>
          {props.map((r) => (
            <div key={r.id} className="ledger">
              <div><strong className={r.entry_type === 'titipan' ? 'in' : 'out'}>{r.entry_type === 'titipan' ? '+' : '−'} {rp(r.amount)}</strong>
                <div className="small muted">{fmtDate(r.entry_date)} · {r.category ? t(r.category) : '-'}</div>
                {r.description && <div className="small">{r.description}</div>}</div>
              <div><button className="link small" onClick={() => decide(r.id, true)}>{t('Setujui')}</button> · <button className="link danger small" onClick={() => decide(r.id, false)}>{t('Tolak')}</button></div>
            </div>
          ))}
        </div>
      )}
      {err && <div className="error">{err}</div>}
      <form className="stack card" onSubmit={add}>
        <div className="grid2">
          <label>{t('Jenis')}<select value={form.entry_type} onChange={(e) => setForm({ ...form, entry_type: e.target.value })}><option value="pemakaian">{t('Pemakaian')}</option><option value="titipan">{t('Titipan dari klien')}</option></select></label>
          <label>{t('Tanggal')}<input type="date" value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} /></label>
          <label>{t('Jumlah (Rp)')}<input inputMode="numeric" placeholder={t('mis. 1.500.000 atau 1,5 juta')} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          {form.entry_type === 'pemakaian' && <label>{t('Kategori')}<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATS.map((c) => <option key={c} value={c}>{t(c)}</option>)}<option value={CAT_MANUAL}>{t('Tulis jenis belanja sendiri…')}</option></select></label>}
          {form.entry_type === 'pemakaian' && form.category === CAT_MANUAL && <label>{t('Jenis belanja')}<input required placeholder={t('mis. sewa mobil, biaya foto udara')} value={form.custom_category} onChange={(e) => setForm({ ...form, custom_category: e.target.value })} /></label>}
        </div>
        <input placeholder={t('Keterangan (untuk apa)')} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button className="primary">{t('Catat')}</button>
      </form>
      {rows.map((r) => (
        <div key={r.id} className="ledger">
          <div><strong className={r.entry_type === 'titipan' ? 'in' : 'out'}>{r.entry_type === 'titipan' ? '+' : '−'} {rp(r.amount)}</strong>
            <div className="small muted">{fmtDate(r.entry_date)} · {r.category ? t(r.category) : '-'}</div>
            {r.description && <div className="small">{r.description}</div>}</div>
          <button className="link danger small" onClick={() => del(r.id)}>{t('Hapus')}</button>
        </div>
      ))}
      {!rows.length && <p className="muted">{t('Belum ada catatan dana.')}</p>}
    </>
  )
}

function Berkas({ m, busy, setBusy, setMsg, analyze, outputs, view, setView, files, reload }) {
  const { t } = useLang()
  async function upload(e) {
    const list = [...e.target.files]
    setBusy(true); setMsg('')
    for (const f of list) {
      const path = `${m.id}/${Date.now()}-${f.name.replace(/[^\w.\-]+/g, '_')}`
      const { error } = await supabase.storage.from('matter-files').upload(path, f, { contentType: f.type })
      if (error) { setMsg(t('Gagal mengunggah ') + f.name + ': ' + error.message); continue }
      await supabase.from('matter_files').insert({ matter_id: m.id, file_name: f.name, storage_path: path, mime: f.type })
    }
    e.target.value = ''
    setBusy(false); reload()
  }
  const openFile = async (f) => { try { window.open(await signedUrl('matter-files', f.storage_path), '_blank') } catch (ex) { setMsg(ex.message) } }
  const delFile = async (f) => {
    if (!confirm(t('Hapus berkas {n}?', { n: f.file_name }))) return
    await supabase.storage.from('matter-files').remove([f.storage_path])
    await supabase.from('matter_files').delete().eq('id', f.id); reload()
  }
  return (
    <>
      <ul className="plain">
        {files.map((f) => (
          <li key={f.id} className="row between">
            <button className="link" onClick={() => openFile(f)}>{f.file_name}</button>
            <button className="link danger small" onClick={() => delFile(f)}>{t('Hapus')}</button>
          </li>
        ))}
        {!files.length && <li className="muted">{t('Belum ada berkas.')}</li>}
      </ul>
      <label className="upload">{busy ? t('Memproses…') : t('Unggah berkas (PDF, Word, gambar, teks)')}<input type="file" multiple hidden onChange={upload} disabled={busy} /></label>
      <button className="primary wide" onClick={analyze} disabled={busy}>{t('Pelajari & analisis kasus')}</button>
      <p className="muted small">{t('Smith membaca semua berkas saat analisis. Hasilnya masuk ke obrolan dan tersimpan di bawah.')}</p>
      <h3>{t('Hasil kerja Smith')}</h3>
      {outputs.map((o) => (
        <div key={o.id} className="card">
          <button className="card-head" onClick={() => setView(view === o.id ? null : o.id)}><strong>{o.title}</strong><span className="muted small">{o.kind} · {fmtDate(o.created_at)}</span></button>
          {view === o.id && <pre className="doc">{o.content}</pre>}
        </div>
      ))}
      {!outputs.length && <p className="muted">{t('Belum ada hasil.')}</p>}
    </>
  )
}

export default function Kasus({ profile, onConversation, target, onOpened }) {
  const { t } = useLang()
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
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('aktif')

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
  useEffect(() => {
    load().then((d) => {
      if (!target) return
      const m = d.find((x) => x.id === target.id)
      if (m) { open(m); if (target.sub) setTab(target.sub) }
      onOpened?.()
    })
  }, [target?.id])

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
    if (!files.length && !sel.brief) return setMsg(t('Unggah berkas atau isi arahan terlebih dahulu.'))
    setBusy(true); setMsg('')
    const { data: conv } = await supabase.from('conversations')
      .insert({ user_id: profile.id, matter_id: sel.id, title: t('Kasus: ') + sel.title, status: 'working', status_note: 'Mempelajari berkas kasus…' }).select().single()
    const prompt = getLang() === 'en' ? `Study all of this case's files carefully. Prepare: (1) summary of facts and chronology, (2) the parties and their legal positions, (3) legal issues and legal basis (verify against official sources), (4) analysis of our strengths and weaknesses and the risks, (5) a tiered strategy including reading the opposing side's mindset and settlement/mediation options, (6) list of evidence and gaps, (7) drafts of the documents that must be prepared right away. Save each section to the case with save_matter_output. If the files clearly state a case number, court, opposing party, or claim value, also fill in that data via update_matter. Then give me an executive summary and ask which draft I want first.${sel.brief ? '\n\nMy instructions: ' + sel.brief : ''}` : `Pelajari seluruh berkas kasus ini dengan teliti. Susun: (1) ringkasan fakta dan kronologi, (2) para pihak dan posisi hukum, (3) isu hukum dan dasar hukum (verifikasi ke sumber resmi), (4) analisis kekuatan dan kelemahan kami serta risiko, (5) strategi bertingkat termasuk pembacaan pola pikir lawan dan opsi penyelesaian/mediasi, (6) daftar bukti dan celah, (7) draft dokumen yang perlu segera disiapkan. Simpan tiap bagian ke kasus dengan save_matter_output. Bila berkas memuat nomor perkara, pengadilan, pihak lawan, atau nilai gugatan yang jelas, isi juga datanya lewat update_matter. Lalu beri saya ringkasan eksekutif dan tanyakan draft mana yang mau dibuat lebih dulu.${sel.brief ? '\n\nArahan saya: ' + sel.brief : ''}`
    await supabase.from('messages').insert({ conversation_id: conv.id, role: 'user', content: prompt })
    try { await callSmith({ job: 'analyze_matter', conversation_id: conv.id, matter_id: sel.id }) } catch (ex) { setMsg(ex.message) }
    setBusy(false)
    onConversation(conv.id)
  }

  const needle = q.trim().toLowerCase()
  const shown = matters.filter((m) =>
    (filter === 'semua' || (filter === 'selesai') === (m.status === 'selesai')) &&
    (!needle || [m.title, m.client_name, m.case_number, m.opposing_party].some((v) => (v || '').toLowerCase().includes(needle))))

  if (form) {
    return (
      <section className="page">
        <h2>{t('Kasus baru')}</h2>
        <form className="stack" onSubmit={create}>
          <input placeholder={t('Nama perkara (mis. Gugatan PT X vs PT Y)')} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input placeholder={t('Nama klien')} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
          <input placeholder={t('Pihak lawan')} onChange={(e) => setForm({ ...form, opposing_party: e.target.value })} />
          <select onChange={(e) => setForm({ ...form, practice_area: e.target.value })} defaultValue=""><option value="" disabled>{t('Bidang')}</option>{AREAS.map((a) => <option key={a} value={a}>{t(a)}</option>)}</select>
          <input inputMode="numeric" placeholder={t('Nilai perkara (Rp, opsional)')} onChange={(e) => setForm({ ...form, case_value: e.target.value })} />
          <textarea rows={3} placeholder={t('Goal perkara (opsional)')} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
          <textarea rows={4} placeholder={t('Arahan awal untuk Smith (opsional)')} onChange={(e) => setForm({ ...form, brief: e.target.value })} />
          <div className="row"><button className="primary">{t('Simpan')}</button><button type="button" className="link" onClick={() => setForm(null)}>{t('Batal')}</button></div>
        </form>
        {msg && <p className="error">{msg}</p>}
      </section>
    )
  }

  if (sel) {
    return (
      <section className="page">
        <button className="link" onClick={() => { setSel(null); load() }}>{t('← Semua kasus')}</button>
        <h2>{sel.title}</h2>
        <p className="muted">{[sel.client_name, sel.case_number, sel.stage].filter(Boolean).join(' · ')}</p>
        <div className="subtabs">
          {[['ringkasan', 'Ringkasan'], ['progres', 'Progres'], ['dana', 'Dana'], ['berkas', 'Berkas']].map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(l)}</button>
          ))}
        </div>
        {msg && <p className="error">{msg}</p>}
        {tab === 'ringkasan' && <Ringkasan m={sel} reload={reload} />}
        {tab === 'progres' && <Progres m={sel} reload={reload} profile={profile} />}
        {tab === 'dana' && <Dana m={sel} profile={profile} />}
        {tab === 'berkas' && <Berkas m={sel} busy={busy} setBusy={setBusy} setMsg={setMsg} analyze={analyze} outputs={outputs} view={view} setView={setView} files={files} reload={reload} />}
      </section>
    )
  }

  return (
    <section className="page">
      <div className="row between"><h2>{t('Kasus')}</h2><button className="primary" onClick={() => setForm({})}>{t('Kasus baru')}</button></div>
      <p className="muted small">{t('Tanya Smith di Obrolan, mis. “Bagaimana progres perkara X dan sisa dananya?”')}</p>
      <div className="filters">
        <input type="search" placeholder={t('Cari nama perkara, klien, atau nomor…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {[['aktif', 'Aktif'], ['selesai', 'Selesai'], ['semua', 'Semua']].map(([k, l]) => (
            <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{t(l)}</button>
          ))}
        </div>
      </div>
      {shown.map((m) => (
        <button key={m.id} className="card row-card" onClick={() => open(m)}>
          <strong>{m.title}</strong>
          <span className="muted small">{[m.client_name, m.stage || t(m.status), m.case_value ? t('nilai ') + rp(m.case_value) : null].filter(Boolean).join(' · ')}</span>
          <span className="small">{t('Saldo dana: ')}<strong>{rp(bal[m.id] || 0)}</strong>{m.next_event_date ? `${t(' · agenda ')}${fmtDate(m.next_event_date)}` : ''}</span>
        </button>
      ))}
      {!matters.length && <p className="muted">{t('Belum ada kasus. Buat kasus, unggah berkasnya, lalu minta Smith mempelajarinya.')}</p>}
      {matters.length > 0 && !shown.length && <p className="muted">{t('Tidak ada kasus yang cocok.')}</p>}
    </section>
  )
}

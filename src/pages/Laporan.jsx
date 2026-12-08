import React, { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { callFn, fmtDate, fmtDateTime, rp, parseRp } from '../api'
import { useLang } from '../i18n'
import { NEW_TOP_UPS_ENABLED, NEW_TOP_UPS_PAUSED_MESSAGE } from '../../shared/top-up-policy.mjs'

const KIND = { dana: 'Laporan pengeluaran', progres: 'Laporan progres & pembaruan' }

async function saveBlob(res, fallback) {
  const blob = await res.blob()
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] || fallback
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// Tombol unduh laporan PDF. Owner langsung; selain owner wajib izin owner (sekali pakai, 24 jam).
export function LaporanButton({ m, kind, profile }) {
  const { t } = useLang()
  const owner = profile.role === 'owner'
  const [req, setReq] = useState(null)
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = async () => {
    if (owner) return
    const { data } = await supabase.from('download_requests').select('*')
      .eq('matter_id', m.id).eq('kind', kind).eq('requested_by', profile.id).neq('status', 'terpakai')
      .order('created_at', { ascending: false }).limit(1)
    setReq(data?.[0] || null)
  }
  useEffect(() => { load() }, [m.id, kind])

  const approved = req?.status === 'disetujui' && new Date(req.expires_at) > new Date()

  async function ask(e) {
    e.preventDefault(); setMsg('')
    const { error } = await supabase.from('download_requests').insert({ matter_id: m.id, kind, requested_by: profile.id, reason: reason.trim() || null })
    if (error) setMsg(error.code === '23505' ? t('Permintaan Anda masih menunggu persetujuan.') : error.message)
    setAsking(false); setReason(''); load()
  }

  async function download() {
    setBusy(true); setMsg('')
    try {
      const res = await callFn('report', { matter_id: m.id, kind, request_id: req?.id })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error === 'approval required' ? t('Izin unduh belum disetujui, sudah dipakai, atau kedaluwarsa.') : j.error || res.status)
      }
      await saveBlob(res, kind + '.pdf')
      if (!owner) setMsg(t('Laporan terunduh. Izin ini sudah terpakai; minta izin lagi untuk unduhan berikutnya.'))
    } catch (ex) { setMsg(String(ex.message || ex)) }
    setBusy(false); load()
  }

  return (
    <div className="report">
      <div className="row between">
        <span className="small"><strong>{t(KIND[kind])}</strong> · PDF</span>
        {owner || approved
          ? <button className="primary sm" onClick={download} disabled={busy}>{busy ? t('Menyiapkan…') : t('Unduh PDF')}</button>
          : req?.status === 'menunggu'
            ? <span className="pill">{t('Menunggu persetujuan')}</span>
            : !asking && <button className="primary sm" onClick={() => setAsking(true)}>{t('Minta izin unduh')}</button>}
      </div>
      {approved && <p className="small muted">{t('Disetujui. Berlaku sekali hingga {d}.', { d: fmtDateTime(req.expires_at) })}</p>}
      {req?.status === 'ditolak' && !asking && <p className="small error">{t('Permintaan sebelumnya ditolak.')}</p>}
      {asking && (
        <form className="row" onSubmit={ask}>
          <input placeholder={t('Alasan / untuk siapa (opsional)')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
          <button className="primary sm">{t('Kirim')}</button>
          <button type="button" className="link" onClick={() => setAsking(false)}>{t('Batal')}</button>
        </form>
      )}
      {owner && <p className="small muted">{t('Sebagai owner Anda dapat langsung mengunduh; unduhan tetap tercatat.')}</p>}
      {msg && <p className="small note">{msg}</p>}
    </div>
  )
}

// Kotak persetujuan unduhan untuk owner
export function Persetujuan() {
  const { t } = useLang()
  const [rows, setRows] = useState([])
  const [log, setLog] = useState([])
  const load = async () => {
    const [{ data: p }, { data: l }] = await Promise.all([
      supabase.from('download_requests').select('*, matters(title)').eq('status', 'menunggu').order('created_at'),
      supabase.from('download_requests').select('*, matters(title)').neq('status', 'menunggu').order('created_at', { ascending: false }).limit(8),
    ])
    setRows(p || []); setLog(l || [])
  }
  useEffect(() => { load() }, [])
  const decide = async (r, status) => { await supabase.from('download_requests').update({ status }).eq('id', r.id); load() }
  const label = { disetujui: 'disetujui', ditolak: 'ditolak', terpakai: 'diunduh' }

  return (
    <div className="card approvals">
      <div className="row between"><strong>{t('Persetujuan unduhan')}</strong>{rows.length > 0 && <span className="pill gold">{rows.length}</span>}</div>
      {!rows.length && <p className="small muted">{t('Tidak ada permintaan yang menunggu.')}</p>}
      {rows.map((r) => (
        <div key={r.id} className="approval">
          <div>
            <strong className="small">{r.requester_name || '-'}</strong>
            <span className="small muted"> · {t(KIND[r.kind])} · {r.matters?.title}</span>
            {r.reason && <div className="small">“{r.reason}”</div>}
            <div className="small muted">{fmtDateTime(r.created_at)}</div>
          </div>
          <div className="row">
            <button className="primary sm" onClick={() => decide(r, 'disetujui')}>{t('Setujui')}</button>
            <button className="link danger" onClick={() => decide(r, 'ditolak')}>{t('Tolak')}</button>
          </div>
        </div>
      ))}
      {log.length > 0 && (
        <details>
          <summary className="small muted">{t('Riwayat unduhan')}</summary>
          <ul className="plain">
            {log.map((r) => (
              <li key={r.id} className="small">{r.requester_name || '-'} · {t(KIND[r.kind])} · {r.matters?.title} · <em>{t(label[r.status])}</em> · {fmtDateTime(r.downloaded_at || r.decided_at || r.created_at)}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

const PAY_STATUS = {
  pending: ['Menunggu pembayaran', ''], settlement: ['Lunas', 'ok'], capture: ['Lunas', 'ok'], expire: ['Kedaluwarsa', 'off'],
  cancel: ['Dibatalkan', 'off'], deny: ['Ditolak', 'off'], failure: ['Gagal', 'off'], refund: ['Dikembalikan', 'warn'],
  partial_refund: ['Dikembalikan sebagian', 'warn'], amount_mismatch: ['Jumlah tidak cocok', 'warn'],
}

// Top-up dana perkara lewat tautan pembayaran Midtrans
export function TopUp({ m, onPaid }) {
  const { t } = useLang()
  const [rows, setRows] = useState([])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ amount: '', payer_name: m.client_name || '', payer_email: '', note: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState(null)

  const load = async () => {
    const { data } = await supabase.from('payments').select('*').eq('matter_id', m.id).order('created_at', { ascending: false })
    setRows(data || [])
  }
  useEffect(() => { load() }, [m.id])

  async function create(e) {
    e.preventDefault(); setMsg('')
    if (!NEW_TOP_UPS_ENABLED) return
    const amount = parseRp(f.amount)
    if (!amount || amount < 10000) return setMsg(t('Minimal Rp10.000.'))
    setBusy(true)
    try {
      const res = await callFn('payment-create', { matter_id: m.id, amount: Math.round(amount), payer_name: f.payer_name, payer_email: f.payer_email, note: f.note })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || res.status)
      setOpen(false); setF({ ...f, amount: '', note: '' }); load()
    } catch (ex) { setMsg(String(ex.message || ex)) }
    setBusy(false)
  }
  const copy = async (p) => { try { await navigator.clipboard.writeText(p.redirect_url); setCopied(p.id); setTimeout(() => setCopied(null), 1800) } catch {} }
  const refresh = () => { load(); onPaid?.() }

  return (
    <div className="card topup">
      <div className="row between">
        <strong>{t('Top-up dana (pembayaran online)')}</strong>
        <button className="link" onClick={refresh}>{t('Muat ulang')}</button>
      </div>
      {NEW_TOP_UPS_ENABLED ? (
      <p className="small muted">{t('Buat tautan pembayaran aman (Midtrans: transfer bank/VA, QRIS, e-wallet, kartu) lalu kirim ke klien. Dana tercatat otomatis sebagai titipan klien setelah pembayaran terverifikasi.')}</p>
      ) : <p className="small muted">{t(NEW_TOP_UPS_PAUSED_MESSAGE)}</p>}
      {NEW_TOP_UPS_ENABLED && !open && <button className="primary sm" onClick={() => setOpen(true)}>{t('Buat tagihan top-up')}</button>}
      {NEW_TOP_UPS_ENABLED && open && (
        <form className="stack" onSubmit={create}>
          <div className="grid2">
            <label>{t('Jumlah (Rp)')}<input inputMode="numeric" required placeholder={t('mis. 1.500.000 atau 1,5 juta')} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
            <label>{t('Nama pembayar')}<input value={f.payer_name} onChange={(e) => setF({ ...f, payer_name: e.target.value })} maxLength={80} /></label>
            <label>{t('Email pembayar (opsional)')}<input type="email" value={f.payer_email} onChange={(e) => setF({ ...f, payer_email: e.target.value })} maxLength={120} /></label>
            <label>{t('Catatan (opsional)')}<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={200} /></label>
          </div>
          <div className="row"><button className="primary" disabled={busy}>{busy ? t('Memproses…') : t('Buat tautan pembayaran')}</button><button type="button" className="link" onClick={() => setOpen(false)}>{t('Batal')}</button></div>
        </form>
      )}
      {msg && <p className="small error">{msg}</p>}
      {rows.map((p) => {
        const [lbl, cls] = PAY_STATUS[p.status] || [p.status, '']
        return (
          <div key={p.id} className="ledger">
            <div>
              <strong>{rp(p.amount)}</strong> <span className={'pill ' + cls}>{t(lbl)}</span>
              <div className="small muted">{fmtDate(p.created_at)} · {p.order_id}{p.payer_name ? ' · ' + p.payer_name : ''}{p.payment_type ? ' · ' + p.payment_type : ''}</div>
              {p.note && <div className="small">{p.note}</div>}
              {(p.status === 'refund' || p.status === 'partial_refund') && <div className="small error">{t('Dana dikembalikan ke pembayar; sesuaikan catatan dana secara manual.')}</div>}
            </div>
            {p.status === 'pending' && p.redirect_url && (
              <div className="row">
                <button className="link" onClick={() => copy(p)}>{copied === p.id ? t('Tersalin') : t('Salin tautan')}</button>
                <a className="link" href={p.redirect_url} target="_blank" rel="noreferrer">{t('Buka')}</a>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

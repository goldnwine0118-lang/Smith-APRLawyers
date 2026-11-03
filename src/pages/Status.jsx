import React, { useEffect, useState } from 'react'
import { getHealth } from '../api'
import { useLang } from '../i18n'

// Panel status sistem untuk owner: menunjukkan konfigurasi server yang belum lengkap.
export default function StatusSistem({ full = false }) {
  const { t } = useLang()
  const [h, setH] = useState(null)
  useEffect(() => { getHealth(true).then(setH) }, [])
  if (!h) return null

  const items = [
    { ok: h.server, need: true, label: 'Kunci server Supabase', fix: 'Isi SUPABASE_SERVICE_ROLE_KEY di Netlify (Supabase > Project Settings > API Keys > secret key). Tanpa ini Smith, laporan PDF, dan pembayaran tidak berjalan.' },
    h.server && { ok: h.db, need: true, label: 'Koneksi database server', fix: 'Kunci server Supabase ditolak. Periksa kembali nilai SUPABASE_SERVICE_ROLE_KEY di Netlify.' },
    { ok: h.ai && h.aiValid !== false, need: true, label: h.aiProvider === 'openrouter' ? 'Kunci AI (otak Smith) · OpenRouter' : 'Kunci Anthropic (otak Smith)', fix: !h.ai ? 'Isi ANTHROPIC_API_KEY di Netlify (console.anthropic.com > API Keys), atau OPENROUTER_API_KEY sebagai alternatif. Tanpa ini Smith tidak bisa menjawab.' : h.aiProvider === 'openrouter' ? 'Kunci OpenRouter ditolak. Periksa nilai OPENROUTER_API_KEY di Netlify, lalu jalankan ulang deploy.' : 'Kunci Anthropic ditolak (tidak valid atau sudah dicabut). Periksa nilai ANTHROPIC_API_KEY di Netlify, lalu jalankan ulang deploy.' },
    h.db && { ok: h.migrations, need: true, label: 'Migrasi database 2.0', fix: 'Jalankan supabase/03-unduhan-pembayaran.sql dan supabase/04-v2.sql di Supabase SQL Editor.' },
    { ok: h.payments, need: false, label: t('Pembayaran Midtrans ({m})', { m: h.paymentsMode }), fix: 'Opsional: isi MIDTRANS_SERVER_KEY dan MIDTRANS_IS_PRODUCTION di Netlify untuk mengaktifkan top-up online.' },
  ].filter(Boolean)
  const problems = items.filter((i) => !i.ok && i.need)
  if (!full && !problems.length) return null

  return (
    <div className={'card status ' + (problems.length ? 'bad' : 'good')}>
      <div className="row between">
        <strong>{t('Status sistem')}</strong>
        <span className={'pill ' + (problems.length ? 'warn' : 'ok')}>{problems.length ? t('{n} perlu diatur', { n: problems.length }) : t('Semua layanan aktif')}</span>
      </div>
      <ul className="plain">
        {items.map((i) => (
          <li key={i.label} className={i.ok ? 'ok' : i.need ? 'bad' : 'opt'}>
            <span className="mark">{i.ok ? '✓' : i.need ? '✕' : '–'}</span>
            <span><strong>{t(i.label)}</strong>{!i.ok && <span className="small muted"> {t(i.fix)}</span>}</span>
          </li>
        ))}
      </ul>
      {problems.length > 0 && <p className="small muted">{t('Setelah mengisi variabel di Netlify (Site configuration > Environment variables), jalankan ulang deploy agar perubahan aktif.')}</p>}
    </div>
  )
}

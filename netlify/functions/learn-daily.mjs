// Fungsi terjadwal: Smith belajar mandiri setiap hari (05:00 WIB = 22:00 UTC).
import { db, internalToken, configStatus } from '../lib/lib.mjs'

const TOPICS = [
  'KUHP baru (UU 1/2023) dan KUHAP baru (UU 20/2025): ketentuan peralihan, praktik penerapan, dan putusan terkait',
  'Perbuatan melawan hukum dan wanprestasi: yurisprudensi Mahkamah Agung terbaru dan SEMA kamar perdata',
  'Tindak pidana korupsi (UU Tipikor): putusan terbaru, pembuktian kerugian negara, uang pengganti, strategi pembelaan',
  'Hukum perseroan dan kontrak: perubahan UUPT, perizinan berusaha, OSS, putusan sengketa pemegang saham',
  'Kepailitan dan PKPU (UU 37/2004): yurisprudensi terbaru, syarat pembuktian sederhana, pengurusan dan pencocokan piutang',
  'Putusan Mahkamah Konstitusi terbaru yang berdampak pada praktik perdata, pidana, ketenagakerjaan, dan usaha',
  'Mediasi di pengadilan (PERMA 1/2016 dan perubahannya) dan teknik negosiasi dalam sengketa perdata',
  'Penagihan piutang, eksekusi jaminan, hak tanggungan, fidusia: aturan dan putusan terbaru',
  'Psikologi negosiasi dan membaca perilaku pihak lawan dalam mediasi dan penyelesaian sengketa',
  'SEMA dan PERMA terbaru Mahkamah Agung serta perubahan hukum acara (e-court, e-litigasi)',
]

export default async () => {
  const cfg = configStatus()
  if (!cfg.server || !cfg.ai) { console.error('learn-daily dilewati: konfigurasi server belum lengkap', cfg); return }
  const day = Math.floor(Date.now() / 86400000)
  const topic = TOPICS[day % TOPICS.length]
  const supabase = db()
  const { data: job } = await supabase.from('jobs').insert({ type: 'learn', payload: { topic }, status: 'queued' }).select().single()
  const base = process.env.URL || process.env.DEPLOY_URL
  if (!base) return
  await fetch(`${base.replace(/\/$/, '')}/.netlify/functions/smith-background`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-smith-internal': internalToken() },
    body: JSON.stringify({ job: 'learn', topic, job_id: job?.id }),
  })
}

export const config = { schedule: '0 22 * * *' }

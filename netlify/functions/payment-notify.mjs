import { readJsonObject } from '../lib/request-security.mjs'
import { db, json } from '../lib/lib.mjs'
import { validSignature, getStatus, isPaid } from '../lib/midtrans.mjs'

// Notifikasi HTTP dari Midtrans. Atur URL ini di dashboard Midtrans:
// Settings > Payment > Notification URL = https://<situs>/.netlify/functions/payment-notify
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  const n = await readJsonObject(req)
  if (!n) return json({ error: 'bad request' }, 400)
  if (!validSignature(n)) return json({ error: 'invalid signature' }, 403)

  const supabase = db()
  const { data: pay } = await supabase.from('payments').select('*').eq('order_id', n.order_id).maybeSingle()
  if (!pay) return json({ ok: true, ignored: 'unknown order' }) // 200 agar Midtrans berhenti mengirim ulang

  // Jangan percaya isi notifikasi: ambil status resmi dari Midtrans dan cocokkan jumlahnya
  let s
  try { s = await getStatus(n.order_id) } catch (e) { console.error(e); return json({ error: 'status check failed' }, 502) }
  if (Math.round(Number(s.gross_amount)) !== Math.round(Number(pay.amount))) {
    await supabase.from('payments').update({ status: 'amount_mismatch', raw: s, updated_at: new Date().toISOString() }).eq('id', pay.id)
    return json({ ok: true, ignored: 'amount mismatch' })
  }

  const paid = isPaid(s)
  await supabase.from('payments').update({
    status: s.transaction_status, payment_type: s.payment_type || null, raw: s, updated_at: new Date().toISOString(),
    ...(paid && !pay.paid_at ? { paid_at: s.settlement_time ? new Date(s.settlement_time.replace(' ', 'T') + '+07:00').toISOString() : new Date().toISOString() } : {}),
  }).eq('id', pay.id)

  if (paid && pay.matter_id) {
    // payment_order_id unik: notifikasi ganda tidak bisa mencatat dana dua kali
    const { error } = await supabase.from('matter_funds').insert({
      matter_id: pay.matter_id, entry_type: 'titipan', amount: pay.amount, category: 'titipan klien',
      entry_date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()),
      description: `Top-up online ${pay.order_id}${s.payment_type ? ' · ' + s.payment_type : ''}${pay.payer_name ? ' · ' + pay.payer_name : ''}`,
      created_by: 'midtrans', payment_order_id: pay.order_id,
    })
    if (error && error.code !== '23505') { console.error(error); return json({ error: 'ledger failed' }, 500) }
  }
  return json({ ok: true })
}

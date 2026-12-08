import { paymentMatches, rupiahAmount, hasUnconfirmedSuccess, settlementTimestamp } from '../lib/payment-security.mjs'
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
  const { data: pay, error: lookupError } = await supabase.from('payments').select('*').eq('order_id', n.order_id).maybeSingle()
  if (lookupError) { console.error('payment lookup failed', lookupError.code); return json({ error: 'payment lookup failed' }, 503) }
  if (!pay) return json({ ok: true, ignored: 'unknown order' }) // 200 agar Midtrans berhenti mengirim ulang

  // Jangan percaya isi notifikasi: ambil status resmi dari Midtrans dan cocokkan jumlahnya
  let s
  try { s = await getStatus(n.order_id) } catch (e) { console.error(e); return json({ error: 'status check failed' }, 502) }
  if (!s || s.order_id !== pay.order_id || (s.currency !== undefined && s.currency !== 'IDR') || typeof s.transaction_status !== 'string' || !s.transaction_status || rupiahAmount(s.gross_amount) === null || rupiahAmount(pay.amount) === null) {
    return json({ error: 'invalid payment status response' }, 502)
  }
  if (!paymentMatches(s, pay)) {
    const { error: mismatchError } = await supabase.from('payments').update({ status: 'amount_mismatch', raw: s, updated_at: new Date().toISOString() }).eq('id', pay.id)
    if (mismatchError) { console.error('payment mismatch update failed', mismatchError.code); return json({ error: 'payment update failed' }, 503) }
    return json({ ok: true, ignored: 'amount mismatch' })
  }

  if (hasUnconfirmedSuccess(s)) return json({ error: 'payment confirmation incomplete' }, 502)
  const paid = isPaid(s)
  const paidAt = paid && !pay.paid_at ? settlementTimestamp(s.settlement_time) : null
  if (paid && !pay.paid_at && !paidAt) return json({ error: 'invalid settlement time' }, 502)
  const { error: updateError } = await supabase.from('payments').update({
    status: s.transaction_status, payment_type: s.payment_type || null, raw: s, updated_at: new Date().toISOString(),
    ...(paidAt ? { paid_at: paidAt } : {}),
  }).eq('id', pay.id)
  if (updateError) { console.error('payment update failed', updateError.code); return json({ error: 'payment update failed' }, 503) }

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

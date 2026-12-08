import { readJsonObject } from '../lib/request-security.mjs'
import crypto from 'node:crypto'
import { db, authenticate, isStaff, json } from '../lib/lib.mjs'
import { createSnap } from '../lib/midtrans.mjs'
import { NEW_TOP_UPS_ENABLED, NEW_TOP_UPS_PAUSED_MESSAGE } from '../../shared/top-up-policy.mjs'

// Staf membuat tagihan top-up dana perkara; hasilnya tautan pembayaran Midtrans untuk dikirim ke klien.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  if (!NEW_TOP_UPS_ENABLED) {
    const response = json({ error: NEW_TOP_UPS_PAUSED_MESSAGE, code: 'top_up_paused' }, 503)
    response.headers.set('Cache-Control', 'no-store')
    return response
  }
  const auth = await authenticate(req)
  if (!auth) return json({ error: 'unauthorized' }, 401)
  if (!isStaff(auth.profile)) return json({ error: 'forbidden' }, 403)

  const body = await readJsonObject(req)
  if (!body) return json({ error: 'bad request' }, 400)
  const amount = Number(body.amount)
  const payerName = String(body.payer_name || '').trim().slice(0, 80)
  const payerEmail = String(body.payer_email || '').trim().slice(0, 120)
  const note = String(body.note || '').trim().slice(0, 200)
  if (!UUID.test(body.matter_id || '')) return json({ error: 'bad request' }, 400)
  if (!Number.isInteger(amount) || amount < 10000 || amount > 5_000_000_000) return json({ error: 'Jumlah harus bilangan bulat Rp10.000 – Rp5.000.000.000' }, 400)
  if (payerEmail && !EMAIL.test(payerEmail)) return json({ error: 'Email pembayar tidak valid' }, 400)

  const supabase = db()
  const { data: matter } = await supabase.from('matters').select('id,title,client_name').eq('id', body.matter_id).maybeSingle()
  if (!matter) return json({ error: 'perkara tidak ditemukan' }, 404)

  const orderId = `APR-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`.toUpperCase()
  const site = (process.env.URL || '').replace(/\/$/, '')
  let snap
  try {
    snap = await createSnap({
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [{ id: 'topup-dana-perkara', price: amount, quantity: 1, name: ('Top-up dana perkara: ' + matter.title).slice(0, 50) }],
      customer_details: { first_name: payerName || matter.client_name || 'Klien', ...(payerEmail ? { email: payerEmail } : {}) },
      expiry: { unit: 'day', duration: 3 },
      ...(site ? { callbacks: { finish: site + '/?pembayaran=selesai' } } : {}),
    })
  } catch (e) {
    return json({ error: String(e.message || e) }, 502)
  }

  const { data, error } = await supabase.from('payments').insert({
    order_id: orderId, matter_id: matter.id, amount, status: 'pending', payer_name: payerName || null,
    payer_email: payerEmail || null, note: note || null, redirect_url: snap.redirect_url, created_by: auth.user.id,
  }).select().single()
  if (error) return json({ error: error.message }, 500)
  return json({ payment: data })
}

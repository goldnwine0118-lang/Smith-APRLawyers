import crypto from 'node:crypto'

// Midtrans Snap. Server key hanya ada di environment Netlify, tidak pernah dikirim ke browser.
const prod = () => process.env.MIDTRANS_IS_PRODUCTION === 'true'
const key = () => {
  const k = process.env.MIDTRANS_SERVER_KEY
  if (!k) throw new Error('MIDTRANS_SERVER_KEY belum diatur')
  return k
}
const basic = () => 'Basic ' + Buffer.from(key() + ':').toString('base64')
const SNAP = () => (prod() ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com') + '/snap/v1/transactions'
const CORE = () => (prod() ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com') + '/v2/'

export async function createSnap(payload) {
  const res = await fetch(SNAP(), {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', authorization: basic() },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.redirect_url) throw new Error('Midtrans: ' + (data.error_messages || [res.status]).join('; '))
  return data
}

// Status resmi langsung dari Midtrans (tidak mempercayai isi notifikasi begitu saja)
export async function getStatus(orderId) {
  const res = await fetch(CORE() + encodeURIComponent(orderId) + '/status', { headers: { accept: 'application/json', authorization: basic() } })
  if (!res.ok) throw new Error('Midtrans status ' + res.status)
  return res.json()
}

// signature_key = SHA512(order_id + status_code + gross_amount + server_key)
export function validSignature(n) {
  if (!n?.signature_key || !n.order_id || !n.status_code || !n.gross_amount) return false
  const expected = crypto.createHash('sha512').update(n.order_id + n.status_code + n.gross_amount + key()).digest('hex')
  const a = Buffer.from(expected), b = Buffer.from(String(n.signature_key))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export const isPaid = (s) => s.transaction_status === 'settlement' || (s.transaction_status === 'capture' && s.fraud_status === 'accept')

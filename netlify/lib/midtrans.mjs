import { verifyPaymentSignature, isPaidStatus } from './payment-security.mjs'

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

// Prefer the dedicated Midtrans webhook secret; legacy fallback only if not configured.
export function validSignature(n) {
  const secret = process.env.MIDTRANS_SIGNATURE_SECRET_KEY || process.env.MIDTRANS_SERVER_KEY
  return verifyPaymentSignature(n, secret)
}

export const isPaid = isPaidStatus

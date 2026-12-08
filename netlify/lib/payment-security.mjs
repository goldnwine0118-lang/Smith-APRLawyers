import crypto from 'node:crypto'

// Exact rupiah amounts: no rounding, exponents, or fractional rupiah.
export function rupiahAmount(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const match = /^(\d+)(?:\.0+)?$/.exec(String(value))
  if (!match) return null
  const amount = Number(match[1])
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

export function verifyPaymentSignature(n, secret) {
  if (typeof secret !== 'string' || !secret || !n || typeof n !== 'object') return false
  if (typeof n.order_id !== 'string' || !n.order_id || typeof n.status_code !== 'string' || !/^\d{3}$/.test(n.status_code)) return false
  if (typeof n.gross_amount !== 'string' || rupiahAmount(n.gross_amount) === null) return false
  if (typeof n.signature_key !== 'string' || !/^[a-f0-9]{128}$/i.test(n.signature_key)) return false
  const expected = crypto.createHash('sha512').update(n.order_id + n.status_code + n.gross_amount + secret).digest()
  return crypto.timingSafeEqual(expected, Buffer.from(n.signature_key, 'hex'))
}

export function paymentMatches(status, payment) {
  const amount = rupiahAmount(status?.gross_amount)
  return amount !== null && amount === rupiahAmount(payment?.amount) &&
    typeof status?.order_id === 'string' && status.order_id === payment?.order_id &&
    (status.currency === undefined || status.currency === 'IDR')
}

export function isPaidStatus(status) {
  return ['settlement', 'capture'].includes(status?.transaction_status) &&
    (status.fraud_status === undefined || status.fraud_status === 'accept')
}

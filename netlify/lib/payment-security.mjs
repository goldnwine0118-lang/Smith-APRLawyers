import crypto from 'node:crypto'

// Exact rupiah amounts: no rounding, exponents, or fractional rupiah.
export function rupiahAmount(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const match = /^(\d+)(?:\.0+)?$/.exec(String(value))
  if (!match || match[0] !== String(value)) return null
  const amount = Number(match[1])
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

export function verifyPaymentSignature(n, secret) {
  if (typeof secret !== 'string' || !secret || !n || typeof n !== 'object') return false
  if (typeof n.order_id !== 'string' || !n.order_id || typeof n.status_code !== 'string' || !/^\d{3}$/.test(n.status_code) || n.status_code.length !== 3) return false
  if (typeof n.gross_amount !== 'string' || rupiahAmount(n.gross_amount) === null) return false
  if (typeof n.signature_key !== 'string' || n.signature_key.length !== 128 || !/^[a-f0-9]{128}$/i.test(n.signature_key)) return false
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
  if (status?.status_code !== '200') return false
  if (status.transaction_status === 'capture') return status.fraud_status === 'accept'
  return status.transaction_status === 'settlement' &&
    (status.fraud_status === undefined || status.fraud_status === 'accept')
}

// A successful-looking response with missing confirmation must not be persisted as paid.
export function hasUnconfirmedSuccess(status) {
  return ['settlement', 'capture'].includes(status?.transaction_status) && !isPaidStatus(status)
}

export function settlementTimestamp(value, now = new Date()) {
  if (value === undefined || value === null || value === '') return now.toISOString()
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) || value.length !== 19) return null
  const date = new Date(value.replace(' ', 'T') + '+07:00')
  if (!Number.isFinite(date.getTime())) return null
  const local = new Date(date.getTime() + 7 * 3600000).toISOString().slice(0,19).replace('T',' ')
  return local === value ? date.toISOString() : null
}

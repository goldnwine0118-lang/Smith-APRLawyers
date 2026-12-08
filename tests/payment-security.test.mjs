import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { rupiahAmount, verifyPaymentSignature, paymentMatches, isPaidStatus } from '../netlify/lib/payment-security.mjs'

const secret = 'test-only-secret'
const base = { order_id: 'APR-TEST', status_code: '200', gross_amount: '10000.00' }
const sign = (n) => ({ ...n, signature_key: crypto.createHash('sha512').update(n.order_id + n.status_code + n.gross_amount + secret).digest('hex') })
const signed = sign(base)
for (const value of [null, '', false, [], {}, '1e4', '10000.01', '-10000', '0', ' 10000', '9007199254740992']) {
  test(`invalid amount ${JSON.stringify(value)}`, () => assert.equal(rupiahAmount(value), null))
}
for (const value of [10000, '10000', '10000.00']) {
  test(`valid amount ${JSON.stringify(value)}`, () => assert.equal(rupiahAmount(value), 10000))
}
test('valid signature', () => assert.equal(verifyPaymentSignature(signed, secret), true))
test('uppercase hex signature', () => assert.equal(verifyPaymentSignature({...signed, signature_key:signed.signature_key.toUpperCase()}, secret), true))
for (const [name, n, key] of [['wrong secret',signed,'other'],['no secret',signed,undefined],['bad hex',{...signed,signature_key:'z'.repeat(128)},secret],['short hex',{...signed,signature_key:'a'},secret],['object field',{...signed,order_id:{}},secret],['numeric amount',{...signed,gross_amount:10000},secret],['fractional amount',sign({...base,gross_amount:'10000.01'}),secret],['tampered amount',{...signed,gross_amount:'20000.00'},secret],['missing body',null,secret]]) {
  test(name, () => assert.equal(verifyPaymentSignature(n,key), false))
}
const pay = { order_id:'APR-TEST', amount:10000 }
test('exact IDR amount', () => assert.equal(paymentMatches({...base,currency:'IDR'},pay),true))
for (const [name,s] of [['wrong order',{...base,order_id:'OTHER'}],['fractional difference',{...base,gross_amount:'10000.49'}],['wrong currency',{...base,currency:'USD'}],['missing amount',{...base,gross_amount:undefined}]]) {
  test(name, () => assert.equal(paymentMatches(s,pay),false))
}
for (const [status, fraud, expected] of [['settlement',undefined,true],['capture','accept',true],['settlement','challenge',false],['capture','deny',false],['pending',undefined,false],['refund',undefined,false]]) {
  test(`${status} ${fraud}`, () => assert.equal(isPaidStatus({transaction_status:status,fraud_status:fraud,status_code:'200'}),expected))
}

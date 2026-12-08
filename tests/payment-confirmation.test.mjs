import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { isPaidStatus, hasUnconfirmedSuccess, rupiahAmount, verifyPaymentSignature, settlementTimestamp } from '../netlify/lib/payment-security.mjs'
for (const [transaction_status, fraud_status, status_code, paid] of [
  ['capture','accept','200',true], ['capture',undefined,'200',false], ['capture','challenge','200',false], ['capture','deny','200',false],
  ['settlement',undefined,'200',true], ['settlement','accept','200',true], ['settlement','deny','200',false],
  ['settlement','accept','201',false], ['settlement','accept',undefined,false], ['pending','accept','200',false], ['refund','accept','200',false]
]) {
  const s = {transaction_status, fraud_status, status_code}
  test(JSON.stringify(s), () => { assert.equal(isPaidStatus(s),paid); assert.equal(hasUnconfirmedSuccess(s), ['capture','settlement'].includes(transaction_status) && !paid) })
}
test('amount with trailing newline', () => assert.equal(rupiahAmount('10000\n'),null))
const n = {order_id:'test',status_code:'200',gross_amount:'10000.00'}
const signature_key = crypto.createHash('sha512').update('test20010000.00secret').digest('hex')
test('signature with newline', () => assert.equal(verifyPaymentSignature({...n,signature_key:signature_key+'\n'},'secret'),false))
test('status with newline', () => assert.equal(verifyPaymentSignature({...n,status_code:'200\n',signature_key},'secret'),false))
for (const [value,expected] of [['2026-12-08 11:00:00','2026-12-08T04:00:00.000Z'],['2026-02-30 11:00:00',null],['bad',null],[{},null],['2026-12-08 25:00:00',null],['2026-12-08 11:00:00\n',null],[undefined,'2026-12-08T00:00:00.000Z']]) {
  test('timestamp '+JSON.stringify(value), () => assert.equal(settlementTimestamp(value,new Date('2026-12-08T00:00:00Z')),expected))
}

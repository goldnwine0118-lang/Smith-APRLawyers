import assert from 'node:assert/strict'
import { test } from 'node:test'
import createPayment from '../netlify/functions/payment-create.mjs'
import { NEW_TOP_UPS_ENABLED, NEW_TOP_UPS_PAUSED_MESSAGE } from '../shared/top-up-policy.mjs'

test('new top-ups are paused before any authentication or payment requests', async (t) => {
  assert.equal(NEW_TOP_UPS_ENABLED, false)
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    assert.fail('Paused top-up must not make network requests')
  })
  const response = await createPayment(new Request('http://localhost/payment-create', {
    method: 'POST', body: JSON.stringify({ amount: 10000 }),
  }))
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), {
    error: NEW_TOP_UPS_PAUSED_MESSAGE, code: 'top_up_paused',
  })
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('unsupported methods remain rejected', async () => {
  const response = await createPayment(new Request('http://localhost/payment-create'))
  assert.equal(response.status, 405)
})

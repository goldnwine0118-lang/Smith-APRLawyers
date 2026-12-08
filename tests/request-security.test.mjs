import test from 'node:test'
import assert from 'node:assert/strict'
import { readJsonObject } from '../netlify/lib/request-security.mjs'

const req = (body) => new Request('https://example.test/', { method: 'POST', body })
for (const raw of ['null','[]','[1]','true','false','0','42','"hello"','{','']) {
  test(`reject ${JSON.stringify(raw)}`, async () => assert.equal(await readJsonObject(req(raw)), null))
}
for (const value of [{}, {job:'chat', conversation_id:'x'}, {amount:10000}]) {
  test(`accept ${JSON.stringify(value)}`, async () => assert.deepEqual(await readJsonObject(req(JSON.stringify(value))), value))
}
test('missing request', async () => assert.equal(await readJsonObject(null), null))
test('body already consumed', async () => { const r = req('{}'); await r.text(); assert.equal(await readJsonObject(r), null) })

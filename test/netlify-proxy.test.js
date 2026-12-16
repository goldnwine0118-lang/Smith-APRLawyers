import assert from 'node:assert/strict'
import { Writable } from 'node:stream'
import { test } from 'node:test'
import handler from '../api/netlify-functions/[name].js'

async function request(t, name, upstream, options = {}) {
  const previous = process.env.SMITH_NETLIFY_SITE_URL
  process.env.SMITH_NETLIFY_SITE_URL = 'https://smith.example'
  t.after(() => {
    if (previous === undefined) delete process.env.SMITH_NETLIFY_SITE_URL
    else process.env.SMITH_NETLIFY_SITE_URL = previous
  })
  const fetch = t.mock.method(globalThis, 'fetch', async () => upstream)
  const chunks = []
  const res = new Writable({
    write(chunk, encoding, done) {
      chunks.push(chunk)
      done()
    },
  })
  const headers = new Headers()
  res.setHeader = (key, value) => headers.set(key, value)
  await handler({ query: { name }, method: 'GET', headers: {}, ...options }, res)
  return { status: res.statusCode, headers, body: Buffer.concat(chunks), calls: fetch.mock.calls }
}

test('health returns decoded JSON without stale compression headers', async t => {
  // Node fetch decompresses the stream but can retain the original headers.
  const upstream = Response.json({ ok: true }, {
    headers: { 'content-encoding': 'gzip', 'content-length': '31' },
  })
  const result = await request(t, 'health', upstream, { url: '/health?lang=id' })
  assert.equal(result.status, 200)
  assert.equal(result.calls[0].arguments[0].href, 'https://smith.example/.netlify/functions/health?lang=id')
  assert.equal(result.headers.get('content-encoding'), null)
  assert.equal(result.headers.get('content-length'), null)
  assert.match(result.headers.get('content-type'), /application\/json/)
  assert.deepEqual(JSON.parse(result.body), { ok: true })
})

test('Smith forwards JSON and accepts an empty 202 response', async t => {
  const result = await request(t, 'smith-background', new Response(null, { status: 202 }), {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: { lang: 'id' },
  })
  const [url, init] = result.calls[0].arguments
  assert.equal(url.pathname, '/.netlify/functions/smith-background')
  assert.equal(init.method, 'POST')
  assert.equal(init.headers.get('content-type'), 'application/json')
  assert.deepEqual(JSON.parse(init.body), { lang: 'id' })
  assert.equal(result.status, 202)
  assert.equal(result.body.length, 0)
})

test('report preserves binary bytes and download metadata', async t => {
  const bytes = Buffer.from([37, 80, 68, 70, 0, 255])
  const upstream = new Response(bytes, { headers: { 'content-disposition': 'attachment; filename=report.pdf' } })
  const result = await request(t, 'report', upstream)
  assert.deepEqual(result.body, bytes)
  assert.equal(result.headers.get('content-disposition'), 'attachment; filename=report.pdf')
})

test('scheduled function stays outside the public routes', async t => {
  const result = await request(t, 'learn-daily')
  assert.equal(result.status, 404)
  assert.equal(result.calls.length, 0)
})

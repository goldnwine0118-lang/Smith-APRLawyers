import assert from 'node:assert/strict'
import { Writable } from 'node:stream'
import { finished } from 'node:stream/promises'
import test from 'node:test'
import handler from '../api/netlify-functions/[name].js'

class MockResponse extends Writable {
  constructor() {
    super()
    this.statusCode = 0
    this.headers = {}
    this.chunks = []
    this.headersSent = false
  }

  setHeader(key, value) {
    this.headers[key.toLowerCase()] = value
  }

  _write(chunk, _encoding, callback) {
    this.headersSent = true
    this.chunks.push(Buffer.from(chunk))
    callback()
  }

  text() {
    return Buffer.concat(this.chunks).toString()
  }
}

async function invoke(request) {
  const response = new MockResponse()
  const complete = finished(response)
  await handler(request, response)
  await complete
  return response
}

test('forwards function requests and streams responses from the default Netlify site', async () => {
  const originalFetch = globalThis.fetch
  const originalBackend = process.env.SMITH_NETLIFY_SITE_URL
  let upstreamUrl
  let upstreamOptions

  process.env.SMITH_NETLIFY_SITE_URL = ''
  globalThis.fetch = async (url, options) => {
    upstreamUrl = String(url)
    upstreamOptions = options
    return new Response('report pdf', {
      status: 200,
      headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="report.pdf"' },
    })
  }

  try {
    const response = await invoke({
      query: { name: 'report' },
      url: '/api/netlify-functions/report?download=1',
      method: 'POST',
      headers: { authorization: 'Bearer test-token', 'content-type': 'application/json' },
      body: { matter_id: 'matter-1' },
    })

    assert.equal(upstreamUrl, 'https://smith-apr-lawyers.netlify.app/.netlify/functions/report?download=1')
    assert.equal(upstreamOptions.headers.get('authorization'), 'Bearer test-token')
    assert.equal(upstreamOptions.body, '{"matter_id":"matter-1"}')
    assert.equal(response.statusCode, 200)
    assert.equal(response.headers['content-type'], 'application/pdf')
    assert.equal(response.text(), 'report pdf')
  } finally {
    globalThis.fetch = originalFetch
    if (originalBackend === undefined) delete process.env.SMITH_NETLIFY_SITE_URL
    else process.env.SMITH_NETLIFY_SITE_URL = originalBackend
  }
})

test('rejects function names outside the allowlist', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => {
    throw new Error('fetch must not be called for a disallowed function')
  }

  try {
    const response = await invoke({
      query: { name: 'arbitrary-path' },
      url: '/api/netlify-functions/arbitrary-path',
      method: 'GET',
      headers: {},
    })

    assert.equal(response.statusCode, 404)
    assert.equal(response.text(), 'Not found')
  } finally {
    globalThis.fetch = originalFetch
  }
})

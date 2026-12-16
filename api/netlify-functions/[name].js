import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'

const FUNCTIONS = new Set([
  'health',
  'payment-create',
  'payment-notify',
  'report',
  'smith-background',
])

export default async function handler(req, res) {
  const name = Array.isArray(req.query.name) ? req.query.name[0] : req.query.name
  if (!FUNCTIONS.has(name)) {
    res.statusCode = 404
    res.end('Not found')
    return
  }

  let backend
  try {
    backend = new URL(process.env.SMITH_NETLIFY_SITE_URL || '')
    if (backend.protocol !== 'https:' || backend.pathname !== '/' || backend.search || backend.hash || backend.username || backend.password) {
      throw new Error('SMITH_NETLIFY_SITE_URL must be an HTTPS site origin')
    }
  } catch (error) {
    console.error('Invalid SMITH_NETLIFY_SITE_URL:', error.message)
    res.statusCode = 503
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'Backend URL is not configured' }))
    return
  }

  const incoming = new URL(req.url || '/', 'https://vercel.local')
  const target = new URL(`/.netlify/functions/${name}`, backend)
  target.search = incoming.search

  const headers = new Headers()
  for (const key of ['accept', 'authorization', 'content-type', 'x-smith-internal']) {
    const value = req.headers[key]
    if (typeof value === 'string') headers.set(key, value)
  }

  let body
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.body !== undefined) {
    body = Buffer.isBuffer(req.body)
      ? req.body
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body)
  }

  try {
    const upstream = await fetch(target, { method: req.method, headers, body })
    res.statusCode = upstream.status
    // fetch already decodes compressed bodies. Do not label decoded bytes as compressed.
    for (const [key, value] of upstream.headers) {
      if (!['connection', 'content-encoding', 'content-length', 'keep-alive', 'transfer-encoding', 'upgrade'].includes(key)) {
        res.setHeader(key, value)
      }
    }
    if (upstream.body) await pipeline(Readable.fromWeb(upstream.body), res)
    else res.end()
  } catch (error) {
    console.error(`Smith Netlify proxy failed for ${name}:`, error)
    if (!res.headersSent) {
      res.statusCode = 502
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ error: 'Backend request failed' }))
    } else {
      res.destroy(error)
    }
  }
}

export const config = { api: { bodyParser: { sizeLimit: '6mb' } } }

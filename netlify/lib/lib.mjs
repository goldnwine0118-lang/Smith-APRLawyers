import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import Anthropic from '@anthropic-ai/sdk'

export const db = () =>
  createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })

// Penyedia AI: Anthropic langsung (utama) atau OpenRouter lewat endpoint yang kompatibel dengan
// format Anthropic (cadangan, aktif bila hanya OPENROUTER_API_KEY yang diisi).
export const aiProvider = () =>
  process.env.ANTHROPIC_API_KEY ? 'anthropic' : process.env.OPENROUTER_API_KEY ? 'openrouter' : null
export const OPENROUTER_BASE = 'https://openrouter.ai/api'
export const anthropic = () =>
  aiProvider() === 'openrouter'
    ? new Anthropic({
        baseURL: OPENROUTER_BASE,
        apiKey: null,
        authToken: process.env.OPENROUTER_API_KEY,
        defaultHeaders: { 'HTTP-Referer': process.env.URL || 'https://smith-apr-lawyers.netlify.app', 'X-OpenRouter-Title': 'Smith APR Lawyers' },
      })
    : new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
export const MODEL = () =>
  aiProvider() === 'openrouter'
    ? process.env.OPENROUTER_MODEL || '~anthropic/claude-sonnet-latest'
    : process.env.SMITH_MODEL || 'claude-opus-5-5'
// Pencarian web bawaan Anthropic belum dipastikan didukung OpenRouter: mati kecuali diaktifkan
export const webSearchEnabled = () => aiProvider() !== 'openrouter' || process.env.OPENROUTER_WEB_SEARCH === 'true'

// Memverifikasi token pengguna; mengembalikan { user, profile } atau null
export async function authenticate(req) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const supabase = db()
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) return null
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single()
  return { user: data.user, profile }
}

export const isStaff = (profile) => ['owner', 'lawyer', 'staff'].includes(profile?.role)

// Token untuk panggilan antar-fungsi (learn-daily -> smith-background). Diturunkan dari
// SMITH_INTERNAL_SECRET bila ada, kalau tidak dari kunci server Supabase, jadi tidak perlu variabel tambahan.
export function internalToken() {
  const base = process.env.SMITH_INTERNAL_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  return base ? crypto.createHmac('sha256', base).update('smith-internal-v1').digest('hex') : null
}
export function isInternal(req) {
  const expected = internalToken()
  const got = req.headers.get('x-smith-internal') || ''
  if (!expected || !/^[a-f0-9]{64}$/.test(got)) return false
  return crypto.timingSafeEqual(Buffer.from(got, 'hex'), Buffer.from(expected, 'hex'))
}

// Kelengkapan konfigurasi server (hanya ya/tidak, tanpa nilai rahasia)
export const configStatus = () => ({
  server: !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
  ai: !!aiProvider(),
  aiProvider: aiProvider(),
  payments: !!process.env.MIDTRANS_SERVER_KEY,
  paymentsMode: process.env.MIDTRANS_IS_PRODUCTION === 'true' ? 'production' : 'sandbox',
})

export const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } })

// Tanggal & waktu Jakarta untuk disuntikkan ke prompt
export function todayJakarta() {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', dateStyle: 'full',
  }).format(new Date())
}

// Domain yang dianggap sumber resmi untuk penandaan kepercayaan
const OFFICIAL = [
  'peraturan.go.id', 'mahkamahagung.go.id', 'putusan3.mahkamahagung.go.id',
  'mkri.id', 'setneg.go.id', 'dpr.go.id', 'kemenkum.go.id', 'ahu.go.id', 'bpk.go.id',
  'ojk.go.id', 'bi.go.id', 'atrbpn.go.id', 'komisiyudisial.go.id',
]
export function tierFor(url) {
  if (!url) return 'user'
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) return 'secondary'
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '')
    const isJdih = host === 'jdih.go.id' || (host.startsWith('jdih.') && host.endsWith('.go.id'))
    return isJdih || OFFICIAL.some((d) => host === d || host.endsWith('.' + d)) ? 'official' : 'secondary'
  } catch {
    return 'secondary'
  }
}

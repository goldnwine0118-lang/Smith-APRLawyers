import { createClient } from '@supabase/supabase-js'
import Anthropic from '@anthropic-ai/sdk'

export const db = () =>
  createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })

export const anthropic = () => new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
export const MODEL = () => process.env.SMITH_MODEL || 'claude-opus-5-5'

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
  'peraturan.go.id', 'jdih.', 'mahkamahagung.go.id', 'putusan3.mahkamahagung.go.id',
  'mkri.id', 'setneg.go.id', 'dpr.go.id', 'kemenkum.go.id', 'ahu.go.id', 'bpk.go.id',
  'ojk.go.id', 'bi.go.id', 'atrbpn.go.id', 'komisiyudisial.go.id',
]
export function tierFor(url) {
  if (!url) return 'user'
  try {
    const host = new URL(url).hostname
    return OFFICIAL.some((d) => host.includes(d)) ? 'official' : 'secondary'
  } catch {
    return 'secondary'
  }
}

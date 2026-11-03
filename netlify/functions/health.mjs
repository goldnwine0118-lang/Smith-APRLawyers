import { db, anthropic, authenticate, configStatus, json, OPENROUTER_BASE } from '../lib/lib.mjs'

// Status sistem untuk panel admin: hanya ya/tidak, tanpa nilai rahasia.
// Validitas kunci Anthropic (GET /v1/models, tanpa biaya token) hanya diperiksa untuk owner yang login,
// agar endpoint publik ini tidak bisa dipakai menghabiskan batas API.
export default async (req) => {
  const cfg = configStatus()
  const out = { ...cfg, db: false, migrations: false }
  if (cfg.server) {
    try {
      const supabase = db()
      const { error } = await supabase.from('firm_profile').select('id').limit(1)
      out.db = !error
      if (out.db) {
        const [a, b] = await Promise.all([
          supabase.from('download_requests').select('id').limit(1),
          supabase.from('payments').select('id').limit(1),
        ])
        out.migrations = !a.error && !b.error
      }
    } catch { out.db = false }
  }
  if (out.db && cfg.ai && req?.headers?.get('authorization')) {
    const auth = await authenticate(req).catch(() => null)
    if (auth?.profile?.role === 'owner') {
      try {
        const check = cfg.aiProvider === 'openrouter'
          ? fetch(OPENROUTER_BASE + '/v1/key', { headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` } })
            .then((r) => { if (!r.ok) throw Object.assign(new Error('openrouter ' + r.status), { status: r.status }) })
          : anthropic().models.list({ limit: 1 })
        await Promise.race([check, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000))])
        out.aiValid = true
      } catch (e) {
        // 401/403 = kunci ditolak; selain itu (jaringan, batas waktu) belum bisa dipastikan
        out.aiValid = e?.status === 401 || e?.status === 403 ? false : null
      }
    }
  }
  const res = json(out)
  res.headers.set('cache-control', 'no-store')
  return res
}

import { db, configStatus, json } from '../lib/lib.mjs'

// Status sistem untuk panel admin: hanya ya/tidak, tanpa nilai rahasia.
export default async () => {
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
  const res = json(out)
  res.headers.set('cache-control', 'no-store')
  return res
}

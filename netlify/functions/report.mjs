import { readJsonObject } from '../lib/request-security.mjs'
import { db, authenticate, isStaff, json } from '../lib/lib.mjs'
import { expenseReport, progressReport, stampTime } from '../lib/pdf.mjs'

// Unduhan laporan perkara (PDF). Selain owner, wajib ada permintaan yang sudah disetujui owner,
// belum kedaluwarsa (24 jam), dan belum dipakai. Setiap izin hanya untuk satu kali unduh.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  const auth = await authenticate(req)
  if (!auth) return json({ error: 'unauthorized' }, 401)
  if (!isStaff(auth.profile)) return json({ error: 'forbidden' }, 403)

  const body = await readJsonObject(req)
  if (!body) return json({ error: 'bad request' }, 400)
  const { matter_id, kind, request_id } = body
  const lang = body.lang === 'en' ? 'en' : 'id'
  if (!UUID.test(matter_id || '') || !['dana', 'progres'].includes(kind)) return json({ error: 'bad request' }, 400)

  const supabase = db()
  const owner = auth.profile.role === 'owner'
  const now = new Date().toISOString()
  let grant

  if (owner) {
    // owner adalah pemberi persetujuan: unduhan langsung, tetap dicatat
    const { data, error } = await supabase.from('download_requests').insert({
      matter_id, kind, requested_by: auth.user.id, requester_name: auth.profile.full_name,
      status: 'terpakai', decided_by: auth.user.id, decided_at: now, downloaded_at: now, reason: 'unduhan owner',
    }).select().single()
    if (error) return json({ error: error.message }, 500)
    grant = { ...data, approver: auth.profile.full_name }
  } else {
    if (!UUID.test(request_id || '')) return json({ error: 'approval required' }, 403)
    // klaim atomik: hanya satu unduhan yang bisa memakai izin ini
    const { data } = await supabase.from('download_requests')
      .update({ status: 'terpakai', downloaded_at: now })
      .eq('id', request_id).eq('requested_by', auth.user.id).eq('matter_id', matter_id).eq('kind', kind)
      .eq('status', 'disetujui').gt('expires_at', now)
      .select().maybeSingle()
    if (!data) return json({ error: 'approval required' }, 403)
    const { data: ap } = await supabase.from('profiles').select('full_name').eq('id', data.decided_by).maybeSingle()
    grant = { ...data, approver: ap?.full_name || 'owner' }
  }

  try {
    const [{ data: matter }, { data: firm }] = await Promise.all([
      supabase.from('matters').select('*').eq('id', matter_id).single(),
      supabase.from('firm_profile').select('*').eq('id', 1).maybeSingle(),
    ])
    if (!matter) throw new Error('perkara tidak ditemukan')
    const stamp = { by: auth.profile.full_name || auth.user.email, at: stampTime(lang), approver: grant.approver, ref: grant.id.slice(0, 8).toUpperCase() }
    let bytes
    if (kind === 'dana') {
      const { data: funds } = await supabase.from('matter_funds').select('*').eq('matter_id', matter_id)
      bytes = await expenseReport({ firm, matter, funds: funds || [], lang, stamp })
    } else {
      const { data: progress } = await supabase.from('matter_progress').select('*').eq('matter_id', matter_id)
      bytes = await progressReport({ firm, matter, progress: progress || [], lang, stamp })
    }
    const slug = String(matter.title || 'perkara').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)
    const name = `${kind === 'dana' ? (lang === 'en' ? 'expense-report' : 'laporan-dana') : (lang === 'en' ? 'progress-report' : 'laporan-progres')}-${slug}.pdf`
    return new Response(bytes, {
      status: 200,
      headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' },
    })
  } catch (e) {
    console.error(e)
    // gagal membuat file: kembalikan izin agar bisa dicoba lagi
    if (!owner) await supabase.from('download_requests').update({ status: 'disetujui', downloaded_at: null }).eq('id', grant.id)
    return json({ error: String(e.message || e) }, 500)
  }
}

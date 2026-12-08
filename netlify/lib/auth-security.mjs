const ROLES = new Set(['owner', 'lawyer', 'staff', 'client'])

export function bearerToken(req) {
  const value = req?.headers?.get?.('authorization')
  if (typeof value !== 'string') return null
  const match = /^Bearer[ \t]+([^\s,]+)$/i.exec(value)
  return match?.[1] || null
}

export async function authenticateWith(req, getDb) {
  const token = bearerToken(req)
  if (!token) return null
  const supabase = getDb()
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user?.id) return null
  const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', data.user.id).single()
  if (profileError || !profile || profile.id !== data.user.id || !ROLES.has(profile.role)) return null
  return { user: data.user, profile }
}

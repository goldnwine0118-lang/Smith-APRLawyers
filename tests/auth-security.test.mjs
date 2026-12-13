import test from 'node:test'
import assert from 'node:assert/strict'
import { bearerToken, authenticateWith } from '../netlify/lib/auth-security.mjs'

const req = (value) => ({ headers: { get: () => value } })
const user = { id: 'user-1' }
function mock({ authError = null, authUser = user, profile = { id: user.id, role: 'client' }, profileError = null } = {}) {
  return () => ({
    auth: { getUser: async (token) => { assert.equal(token, 'token'); return { data: { user: authUser }, error: authError } } },
    from: (table) => { assert.equal(table, 'profiles'); return { select: () => ({ eq: (key, id) => { assert.equal(key, 'id'); assert.equal(id, user.id); return { single: async () => ({ data: profile, error: profileError }) } } }) } },
  })
}
for (const [value, expected] of [[null,null],['token',null],['Basic token',null],['Bearer',null],['Bearer token','token'],['bEaReR token','token'],['Bearer token extra',null],['Bearer token,other',null],['Bearer   token','token']]) {
  test(`bearer ${String(value)}`, () => assert.equal(bearerToken(req(value)), expected))
}
test('missing request', () => assert.equal(bearerToken(null), null))
test('missing token never accesses database', async () => assert.equal(await authenticateWith(req(null), () => { throw new Error('unexpected DB access') }), null))
for (const role of ['owner','lawyer','staff','client']) {
  test(`valid ${role}`, async () => assert.deepEqual(await authenticateWith(req('Bearer token'), mock({ profile: { id:user.id, role } })), { user, profile: { id:user.id, role } }))
}
for (const [label, options] of [['auth error',{authError:{message:'invalid'}}],['missing user',{authUser:null}],['missing profile',{profile:null}],['profile error',{profileError:{message:'query failed'}}],['wrong profile',{profile:{id:'other',role:'owner'}}],['unknown role',{profile:{id:user.id,role:'admin'}}],['null role',{profile:{id:user.id,role:null}}]]) {
  test(label, async () => assert.equal(await authenticateWith(req('Bearer token'), mock(options)), null))
}

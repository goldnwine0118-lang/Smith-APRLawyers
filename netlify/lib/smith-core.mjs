import { createHash } from 'node:crypto';

// Phase 1: local, dependency-free policy and audit primitives.
// Not an authorization boundary: callers must authenticate and enforce tenant access.
export function chooseExecution({ classification, localAvailable, freeCloudApproved = false }) {
  if (!['public','internal','confidential'].includes(classification)) throw new Error('Invalid classification');
  if (localAvailable === true) return 'local';
  if (classification === 'public' && freeCloudApproved === true) return 'approved-free-cloud';
  return 'manual';
}
export function estimateTravel({ days, travelers, transport = 0, lodging = 0, meals = 0, contingency = 0 }) {
  if (!Number.isSafeInteger(days) || days < 1 || days > 30 || !Number.isSafeInteger(travelers) || travelers < 1 || travelers > 100) throw new Error('Invalid trip');
  for (const value of [transport,lodging,meals,contingency]) if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid IDR amount');
  if (contingency > 100) throw new Error('Invalid contingency percent');
  const subtotal = travelers * (transport + (days-1)*lodging + days*meals);
  const total = subtotal + Math.ceil(subtotal*contingency/100);
  if (!Number.isSafeInteger(total)) throw new Error('Budget overflow');
  return { currency: 'IDR', subtotal, total, estimateOnly: true };
}
const digest = x => createHash('sha256').update(x).digest('hex');
export function auditEntry({ sequence, previousHash, agent, action, inputDigest, outputDigest, timestamp }) {
  if (!Number.isSafeInteger(sequence) || sequence < 0 || ![previousHash,inputDigest,outputDigest].every(x=>typeof x==='string' && /^[a-f0-9]{64}$/.test(x))) throw new Error('Invalid audit fields');
  if (![agent,action,timestamp].every(x=>typeof x==='string' && x.length>0)) throw new Error('Invalid metadata');
  const payload = [sequence,previousHash,agent,action,inputDigest,outputDigest,timestamp];
  return { payload, hash: digest(JSON.stringify(payload)) };
}
export function verifyAudit(entries, expectedHead) {
  if (!Array.isArray(entries) || typeof expectedHead !== 'string') return false;
  let previous = '0'.repeat(64);
  for (let i=0;i<entries.length;i++) {
    const e=entries[i];
    if (!e || !Array.isArray(e.payload) || e.payload.length!==7 || e.payload[0]!==i || e.payload[1]!==previous || digest(JSON.stringify(e.payload))!==e.hash) return false;
    previous=e.hash;
  }
  return previous===expectedHead;
}

import { supabase } from './supabase'
import { getLang } from './i18n'

// Memanggil fungsi latar belakang Smith (membalas 202 segera; hasil dibaca lewat polling database)
export async function callSmith(payload) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  const res = await fetch('/.netlify/functions/smith-background', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...payload, lang: getLang() }),
  })
  if (!res.ok && res.status !== 202) throw new Error((getLang() === 'en' ? 'Smith cannot be reached (' : 'Smith tidak dapat dihubungi (') + res.status + ')')
}

// Memanggil fungsi Netlify biasa dengan token pengguna; mengembalikan Response apa adanya
export async function callFn(name, payload) {
  const { data } = await supabase.auth.getSession()
  return fetch('/.netlify/functions/' + name, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify({ ...payload, lang: getLang() }),
  })
}

// Status konfigurasi server (cache 60 detik). null bila endpoint tidak tersedia (mis. pratinjau lokal).
// deep=true mengirim token login agar server juga memeriksa validitas kunci Anthropic (khusus owner).
const healthCache = {}
export async function getHealth(deep = false) {
  const k = deep ? 'deep' : 'basic'
  if (healthCache[k] && Date.now() - healthCache[k].at < 60000) return healthCache[k].data
  try {
    const headers = {}
    if (deep) {
      const { data } = await supabase.auth.getSession()
      if (data.session) headers.authorization = `Bearer ${data.session.access_token}`
    }
    const res = await fetch('/.netlify/functions/health', { cache: 'no-store', headers })
    const data = res.ok && /json/.test(res.headers.get('content-type') || '') ? await res.json() : null
    healthCache[k] = { at: Date.now(), data }
    return data
  } catch { return null }
}

export async function signedUrl(bucket, path) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 600)
  if (error) throw error
  return data.signedUrl
}

export const fmtDateTime = (d) =>
  new Intl.DateTimeFormat(getLang() === 'en' ? 'en-GB' : 'id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d))

export const fmtDate = (d) =>
  new Intl.DateTimeFormat(getLang() === 'en' ? 'en-GB' : 'id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d))

export const rp = (n) => { const v = Math.round(Number(n) || 0); return (v < 0 ? '-' : '') + 'Rp' + new Intl.NumberFormat('id-ID').format(Math.abs(v)) }
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())

// Membaca jumlah rupiah: "1.500.000", "Rp1.500.000,00", "1,5 juta", "750 ribu", atau angka dari database ("2450000000.00").
const UNIT = { miliar: 1e9, milyar: 1e9, juta: 1e6, jt: 1e6, ribu: 1e3, rb: 1e3 };
function parseRupiah(text) {
  const re = /(rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(miliar|milyar|juta|jt|ribu|rb)?(?![a-z0-9])/gi;
  let best = null;
  for (const m of String(text || '').matchAll(re)) {
    const hasRp = !!m[1], unit = (m[3] || '').toLowerCase();
    let n = m[2], v;
    if (unit) {
      if (n.includes(',')) n = n.replace(/\./g, '').replace(',', '.');
      else if (!/\.\d{1,2}$/.test(n)) n = n.replace(/\./g, '');
      v = parseFloat(n) * UNIT[unit];
    } else {
      n = n.replace(/,\d{1,2}$/, '').replace(/[.,]/g, '');
      v = parseFloat(n);
    }
    const score = (unit || hasRp ? 2 : 0) + (v >= 1000 ? 1 : 0);
    if (!best || score > best.score) best = { v, score };
  }
  return best && (best.score >= 2 || best.v >= 10000) ? Math.round(best.v) : null;
}
export function parseRp(v) {
  if (v === '' || v == null) return null
  if (typeof v === 'number') return v
  const s = String(v).trim()
  if (/^\d+(\.\d{1,2})?$/.test(s)) return Number(s)
  return parseRupiah(/rp/i.test(s) ? s : 'Rp' + s)
}

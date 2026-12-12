export const MAX_FILE = 1024 * 1024
export const MAX_FILES = 20
export const MAX_PREVIEW = 2000
const id = () => globalThis.crypto.randomUUID()
export const newCase = title => ({id:id(), title:title.trim().slice(0,120), revision:0, events:[], files:[], review:null})
export function revise(c, patch) { return {...c,...patch, revision:c.revision+1, review:null} }
export function orderEvents(events) { return [...events].sort((a,b)=>a.date.localeCompare(b.date)) }
export function addEvent(c,{date,category,source,note}) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !['Fakta','Keterangan','Dugaan'].includes(category) || !source.trim() || !note.trim()) throw Error('Lengkapi tanggal, kategori, sumber, dan catatan.')
  return revise(c,{events:[...c.events,{id:id(),date,category,source:source.trim().slice(0,240),note:note.trim().slice(0,3000)}]})
}
export async function inspectFile(file) {
  const base={id:id(),name:file.name.slice(0,255),size:file.size,sha256:null,preview:''}
  if(file.size>MAX_FILE) return {...base,status:'oversize'}
  if(!/\.(txt|md|csv|json)$/i.test(file.name)) return {...base,status:'unsupported'}
  try {
    const bytes=await file.arrayBuffer()
    if(bytes.byteLength!==file.size || bytes.byteLength>MAX_FILE) return {...base,status:'unreadable'}
    const full=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    if(!full.trim() || full.includes('\0')) return {...base,status:'unreadable'}
    const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes)
    const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
    return {...base,status:'read',sha256,preview:full.slice(0,MAX_PREVIEW),previewTruncated:full.length>MAX_PREVIEW,confirmed:false}
  }catch{return {...base,status:'unreadable'}}
}
export function setFileConfirmation(c,fileId,confirmed) {
  return revise(c,{files:c.files.map(f=>f.id===fileId&&f.status==='read'?{...f,confirmed:confirmed===true}:f)})
}
export function reviewProblems(c) {
  return [!c.events.length&&'Tambahkan setidaknya satu catatan kronologi.',!c.files.length&&'Tambahkan setidaknya satu berkas.',c.files.some(f=>f.status!=='read')&&'Keluarkan berkas yang tidak berhasil dibaca atau ganti dengan UTF-8.',c.files.some(f=>f.status==='read'&&!f.confirmed)&&'Konfirmasi peninjauan setiap berkas yang terbaca.'].filter(Boolean)
}
export async function fingerprint(c) {
  const packet={id:c.id,title:c.title,revision:c.revision,events:orderEvents(c.events),files:c.files.map(({id,name,size,status,sha256,confirmed})=>({id,name,size,status,sha256,confirmed:confirmed===true}))}
  const enc=new TextEncoder().encode(JSON.stringify(packet))
  return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',enc)),x=>x.toString(16).padStart(2,'0')).join('')
}
export async function approve(c) {
  const problems=reviewProblems(c)
  if(problems.length) throw Error(problems.join(' '))
  return {...c,review:{revision:c.revision,fingerprint:await fingerprint(c),at:new Date().toISOString()}}
}
export async function makeReceipt(c) {
  if(!c.review || c.review.revision!==c.revision || reviewProblems(c).length || c.review.fingerprint!==await fingerprint(c)) throw Error('Paket saat ini belum disetujui.')
  return {format:'smith-offline-receipt-v1',kind:'Ringkasan manual, bukan analisis AI',title:c.title,...c.review,events:orderEvents(c.events),files:c.files.map(({name,size,sha256})=>({name,size,sha256,status:'dibaca dan ditinjau'}))}
}

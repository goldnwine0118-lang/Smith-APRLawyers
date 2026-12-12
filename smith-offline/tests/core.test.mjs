import test from 'node:test'
import assert from 'node:assert/strict'
import {MAX_FILE,MAX_PREVIEW,newCase,revise,addEvent,orderEvents,inspectFile,setFileConfirmation,approve,makeReceipt} from '../src/core.mjs'
const sample=()=>addEvent(newCase('Perkara Sintetis'),{date:'2026-12-01',category:'Fakta',source:'Bukti A, hal. 1',note:'Catatan uji.'})
const file=(contents,fileName)=>new File([contents],fileName)
const good=async()=>{const f=await inspectFile(file('Bukti simulasi','bukti.txt'));return setFileConfirmation(revise(sample(),{files:[f]}),f.id,true)}
test('empty and unconfirmed packets fail closed',async()=>{
  await assert.rejects(approve(newCase('Uji')),/kronologi/)
  const f=await inspectFile(file('Isi','a.md'))
  await assert.rejects(approve(revise(sample(),{files:[f]})),/Konfirmasi/)
})
test('supported text read, hashed, and preview explicitly truncated',async()=>{
  const f=await inspectFile(file('x'.repeat(MAX_PREVIEW+1),'a.csv'))
  assert.equal(f.status,'read');assert.match(f.sha256,/^[a-f0-9]{64}$/)
  assert.ok(f.previewTruncated);assert.equal(f.preview.length,MAX_PREVIEW);assert.equal(f.confirmed,false)
})
test('unsupported and oversize files never read',async()=>{
  const read=()=>{throw Error('must not read')}
  assert.equal((await inspectFile({name:'sample.pdf',size:100,arrayBuffer:read})).status,'unsupported')
  assert.equal((await inspectFile({name:'sample.txt',size:MAX_FILE+1,arrayBuffer:read})).status,'oversize')
})
test('broken UTF-8, blank text, and mismatched bytes are isolated',async()=>{
  assert.equal((await inspectFile(file(Uint8Array.of(0xff),'bad.txt'))).status,'unreadable')
  assert.equal((await inspectFile(file('   ','empty.txt'))).status,'unreadable')
  assert.equal((await inspectFile({name:'bad.txt',size:0,arrayBuffer:async()=>new ArrayBuffer(1)})).status,'unreadable')
  assert.equal((await inspectFile(file('valid','test.md'))).status,'read')
})
test('approval creates a manual export and excludes source body',async()=>{
  const r=await makeReceipt(await approve(await good()))
  assert.equal(r.kind,'Ringkasan manual, bukan analisis AI')
  assert.doesNotMatch(JSON.stringify(r),/Bukti simulasi|preview/)
  assert.equal(r.files[0].name,'bukti.txt');assert.match(r.fingerprint,/^[a-f0-9]{64}$/)
})
test('chronology edits and confirmation changes immediately revoke approval',async()=>{
  const c=await approve(await good())
  await assert.rejects(makeReceipt(revise(c,{events:[]})),/belum disetujui/)
  await assert.rejects(makeReceipt(setFileConfirmation(c,c.files[0].id,false)),/belum disetujui/)
})
test('fingerprint rejects changed metadata even without revision update',async()=>{
  const c=await approve(await good())
  await assert.rejects(makeReceipt({...c,title:'Judul diganti'}),/belum disetujui/)
})
test('different files with the same name get different hashes',async()=>{
  const a=await inspectFile(file('A','bukti.txt')),b=await inspectFile(file('B','bukti.txt'))
  assert.notEqual(a.sha256,b.sha256)
  assert.notEqual(a.id,b.id)
})
test('chronology orders dates and does not mutate source',()=>{
  const e=[{date:'2026-12-02'},{date:'2026-12-01'}]
  assert.equal(orderEvents(e)[0].date,'2026-12-01');assert.equal(e[0].date,'2026-12-02')
})

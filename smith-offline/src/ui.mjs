import {receiptWord} from './word.mjs'
import {MAX_FILES,MAX_PREVIEW,newCase,revise,orderEvents,addEvent,inspectFile,setFileConfirmation,reviewProblems,approve,makeReceipt} from './core.mjs'
const $=id=>document.getElementById(id)
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
const btn=(text,fn)=>{const b=node('button',text,'secondary');b.type='button';b.addEventListener('click',fn);return b}
const entries=new Map()
let activeId=null
const reading=new Set()
const saving=new Set()
const current=()=>entries.get(activeId)
const status=msg=>{$('status').textContent=msg}
const update=(c,msg)=>{entries.set(c.id,c);$('report').replaceChildren();render();if(msg)status(msg)}
const statuses={read:'Dibaca lokal',oversize:'Lewat batas ukuran',unsupported:'Format belum didukung',unreadable:'Tidak dapat dibaca'}
function render(){
  const c=current()
  $('cases').replaceChildren()
  if(!c){$('cases').append(node('option','Belum ada perkara'));$('cases').disabled=true;$('active').hidden=true;return}
  $('active').hidden=false;$('cases').disabled=false
  for(const entry of entries.values()){const option=node('option',entry.title);option.value=entry.id;$('cases').append(option)}
  $('cases').value=activeId
  $('title').textContent=c.title
  $('revision').textContent='Revisi '+c.revision
  $('events').replaceChildren()
  for(const ev of orderEvents(c.events)){
    const li=node('li',undefined,'item')
    li.append(node('strong',ev.date+' · '+ev.category),node('p',ev.source),node('p',ev.note),
      btn('Hapus catatan',()=>update(revise(current(),{events:current().events.filter(x=>x.id!==ev.id)}),'Catatan dihapus.')))
    $('events').append(li)
  }
  $('files').replaceChildren()
  for(const f of c.files){
    const li=node('li',undefined,'item')
    li.append(node('strong',f.name),node('p',statuses[f.status]+' · '+f.size+' byte',f.status==='read'?'':'bad'))
    if(f.status==='read'){
      const details=node('details')
      details.append(node('summary',f.previewTruncated?'Pratinjau '+MAX_PREVIEW+' karakter; untuk sisanya lihat berkas asli':'Lihat teks yang dibaca'),node('pre',f.preview))
      const label=node('label')
      const box=node('input');box.type='checkbox';box.checked=f.confirmed
      box.addEventListener('change',()=>update(setFileConfirmation(current(),f.id,box.checked),'Status peninjauan diperbarui.'))
      label.append(box,document.createTextNode('Saya telah meninjau berkas asli.'))
      li.append(details,label)
    }
    li.append(btn('Keluarkan berkas',()=>update(revise(current(),{files:current().files.filter(x=>x.id!==f.id)}),'Berkas dikeluarkan.')))
    $('files').append(li)
  }
  const busy=reading.has(c.id)||saving.has(c.id)
  $('evidence').disabled=reading.has(c.id)
  const errors=reviewProblems(c)
  $('approve').disabled=busy||errors.length>0||Boolean(c.review)
  $('json').disabled=$('word').disabled=$('pdf').disabled=busy||!c.review
  $('review-info').textContent=c.review?'Disetujui · revisi '+c.review.revision:c.files.length||c.events.length?(errors.join(' ')||'Paket siap diperiksa dan disetujui.'):'Belum ada paket untuk disetujui.'
}
$('case-form').addEventListener('submit',e=>{
  e.preventDefault()
  const name=$('case-name').value.trim()
  if(!name)return status('Masukkan judul perkara.')
  if(entries.size>=25)return status('Batas sesi: 25 perkara.')
  const c=newCase(name);activeId=c.id;e.currentTarget.reset();$('event-form').reset();update(c,'Perkara dibuat di sesi lokal.')
})
$('cases').addEventListener('change',e=>{activeId=e.target.value;$('report').replaceChildren();$('event-form').reset();status('Perkara aktif diganti.');render()})
$('event-form').addEventListener('submit',e=>{
  e.preventDefault()
  try{const c=addEvent(current(),Object.fromEntries(new FormData(e.currentTarget)));e.currentTarget.reset();update(c,'Catatan ditambahkan.')}
  catch(err){status(err.message)}
})
$('evidence').addEventListener('change',async e=>{
  const target=e.target,c=current()
  const files=Array.from(target.files);target.value=''
  if(!c||!files.length)return
  if(reading.has(c.id))return
  const allowed=MAX_FILES-c.files.length
  if(files.length>allowed)return status('Pemilihan melebihi batas 20 berkas. Kurangi jumlahnya dan pilih ulang.')
  reading.add(c.id);render();status('Membaca berkas di perangkat…')
  const checked=[]
  try{
    for(const file of files)checked.push(await inspectFile(file))
    const latest=entries.get(c.id)
    if(latest)update(revise(latest,{files:[...latest.files,...checked]}),activeId===c.id?'Status berkas tersedia di checklist.':undefined)
  }catch{status('Bacaan tidak selesai; paket tidak ditambah.')}
  finally{reading.delete(c.id);render()}
})
$('approve').addEventListener('click',async ()=>{
  const c=current();if(!c||reading.has(c.id)||saving.has(c.id))return
  saving.add(c.id);render()
  try{
    const approved=await approve(c)
    if(entries.get(c.id)!==c||activeId!==c.id)return status('Paket berubah atau perkara berganti. Tinjau ulang.')
    update(approved,'Paket disetujui. Ekspor yang tersedia adalah ringkasan manual.')
  }catch(err){status(err.message)}
  finally{saving.delete(c.id);render()}
})
async function exportCurrent(format){
  const c=current();if(!c||reading.has(c.id))return
  try{
    const r=await makeReceipt(c)
    if(entries.get(c.id)!==c||activeId!==c.id||reading.has(c.id))return status('Paket berubah. Tinjau ulang.')
    if(format==='json'||format==='word'){
      const data=format==='word'?receiptWord(r):new Blob([JSON.stringify(r,null,2)+'\n'],{type:'application/json'})
      const url=URL.createObjectURL(data)
      const link=node('a');link.href=url;link.download='smith-ringkasan-revisi-'+r.revision+(format==='word'?'.docx':'.json');document.body.append(link);link.click();link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),1000);status('Ringkasan dibuat. Simpan salinan dengan aman.')
    }else{
      const report=$('report')
      report.replaceChildren(node('h1',r.title),node('p',r.kind),node('p','Revisi '+r.revision+' · '+r.at),node('p','Sidik paket: '+r.fingerprint),node('h2','Kronologi'))
      for(const ev of r.events){const line=node('section',undefined,'item');line.append(node('strong',ev.date+' · '+ev.category),node('p',ev.source),node('p',ev.note));report.append(line)}
      report.append(node('h2','Daftar bukti'))
      for(const f of r.files){const line=node('section',undefined,'item');line.append(node('strong',f.name),node('p',f.size+' byte · '+f.status),node('p','SHA-256: '+f.sha256));report.append(line)}
      window.print()
    }
  }catch(err){status(err.message)}
}
$('json').addEventListener('click',()=>exportCurrent('json'))
$('word').addEventListener('click',()=>exportCurrent('word'))
$('pdf').addEventListener('click',()=>exportCurrent('pdf'))
window.addEventListener('afterprint',()=>$('report').replaceChildren())
render()

import {draftWord} from './word.js';
const $=id=>document.getElementById(id), history=[], packet=[];
let active=null, approved=null, revision=0, ready=false;
const status=(s,error=false)=>{$('status').textContent=s;$('status').classList.toggle('error',error)};
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node};
const button=(label,fn)=>{const node=el('button',label);node.type='button';node.onclick=fn;return node;};
async function health(){try{
 const j=await (await fetch('/api/health')).json();ready=j.ready;
 $('health').textContent=ready?'● '+j.model+' · Lokal':'○ Model belum siap';
 $('health').classList.toggle('ready',ready);
 }catch{$('health').textContent='○ Server belum siap';ready=false;}
}
$('health').onclick=health;
function render(){
 $('packet').replaceChildren();
 packet.forEach((f,i)=>{
  const li=el('li');li.append(el('span',f.name),button('Hapus',()=>{packet.splice(i,1);changed()}));
  li.lastChild.disabled=!!active;$('packet').append(li);
 });
 $('approve').hidden=!packet.length;$('approve').disabled=!!active||!!approved;
 $('files').disabled=!!active;$('demo').disabled=!!active;
 $('packetStatus').textContent=packet.length?(approved?'Paket disetujui':'Paket belum disetujui'):'';
 $('send').hidden=!!active;$('stop').hidden=!active;
}
function changed(){approved=null;revision++;history.length=0;render()}
$('approve').onclick=async()=>{
 const at=revision;
 const payload=JSON.stringify(packet.map((f,i)=>({id:'B'+(i+1),name:f.name,text:f.text})));
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
 if(at===revision&&!active){approved=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');render();}
};
$('files').onchange=async()=>{
 const input=$('files'), chosen=[...input.files], rejected=[];const at=revision;
 const additions=[];
 for(const f of chosen){
  if(packet.length+additions.length>=12||f.name.length>180||!(/\.(txt|md|csv|json)$/i.test(f.name))||f.size>240000){rejected.push(f.name);continue;}
  try{const t=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());if(!t.trim()||t.length>60000||t.includes('\0'))throw Error();additions.push({name:f.name,text:t});}
  catch{rejected.push(f.name);}
 }
 input.value='';
 if(at!==revision||active){status('Paket berubah saat berkas dibaca. Tambahkan kembali.',true);return;}
 if(additions.length){packet.push(...additions);changed();}
 if(rejected.length)status('Tidak dimasukkan (format, ukuran, atau batas berkas): '+rejected.join(', '),true);
};
$('new').onclick=()=>{
 if(active){status('Hentikan tugas sebelum membuka percakapan baru.',true);return;}
 history.length=0;packet.length=0;changed();$('messages').replaceChildren();
 $('welcome').hidden=false;$('prompt').value='';status('Model lokal · Tanpa API berbayar');$('prompt').focus();
};
$('demo').onclick=()=>{
 if(packet.length){status('Contoh tidak mengganti paket yang sedang dibuka. Gunakan Percakapan baru.',true);return;}
 packet.push({name:'Contoh-fiktif.txt',text:'2026-05-18 Berita acara mencatat penyerahan dokumen.\n2026-05-04 Surat nomor 17 mencatat konfirmasi pesanan.\n2026-05-12 Bukti transfer mencatat pembayaran tahap awal.'});
 changed();$('prompt').value='Susun kronologi dari bukti fiktif ini, sertakan rujukan dan catatan verifikasi.';$('approve').focus();
};
$('draft').onclick=()=>{$('prompt').value='Siapkan draf surat permintaan klarifikasi. Gunakan placeholder untuk fakta yang belum saya berikan.';$('prompt').focus()};
function scroll(){requestAnimationFrame(()=>{const f=$('feed');f.scrollTop=f.scrollHeight; if(innerWidth<=720) $('messages').lastElementChild?.scrollIntoView({block:'nearest'});});}
function article(role,text){const node=el('article','',role);node.append(el('h2',role==='user'?'Anda':'Smith'),el('p',text,'response'));$('messages').append(node);return node;}
function download(label,content){const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type:'text/plain;charset=utf-8'}));const a=el('a');a.href=url;a.download=label;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function send(){
 if(active)return;
 const prompt=$('prompt').value.trim();if(!prompt)return;
 if(packet.length&&!approved){status('Setujui paket bukti untuk dipakai Smith.',true);$('approve').focus();return;}
 $('welcome').hidden=true;$('prompt').value='';article('user',prompt);
 const answer=article('assistant','');const output=answer.querySelector('.response'), steps=el('div','','steps');
 answer.prepend(steps);const messages=[...history.slice(-14),{role:'user',content:prompt}];
 active=new AbortController();render();status('Smith sedang bekerja…');scroll();
 let done=false,result='',sources=[],timeline=[];
 try{
  const r=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},signal:active.signal,body:JSON.stringify({messages,files:packet,approved})});
  if(!r.ok)throw Error((await r.json()).error);
  let buf='';const decoder=new TextDecoder();const reader=r.body.getReader();
  try{while(true){const {done:closed,value}=await reader.read();if(closed)break;buf+=decoder.decode(value,{stream:true});
   let end;while((end=buf.indexOf('\n'))>=0){
    const event=JSON.parse(buf.slice(0,end));buf=buf.slice(end+1);
    if(event.type==='delta'){result+=event.text;output.textContent=result;}
    else if(event.type==='step'){steps.append(el('div','✓ '+event.text+(event.count==null?'':' · '+event.count)));}
    else if(event.type==='sources')sources=event.rows;
    else if(event.type==='timeline'){
     timeline=event.rows;
     const details=el('details','','sources'),list=el('ol');
     details.open=true;scroll();
     details.append(el('summary','Kronologi sumber (lama → baru) · '+event.rows.length));
     for(const row of event.rows)list.append(el('li',row.date+' · ['+row.ref+'] '+row.quote));
     details.append(list);answer.insertBefore(details,output);
    }
    else if(event.type==='error')throw Error(event.text);
    else if(event.type==='done')done=true;
   }
  }}finally{await reader.cancel().catch(()=>{});}
  if(!done||!result.trim())throw Error('Jawaban belum lengkap.');
  history.push({role:'user',content:prompt},{role:'assistant',content:result.slice(0,12000)});
  if(history.length>16)history.splice(0,history.length-16);
  if(sources.length){
   const details=el('details','','sources'), list=el('ul');
   details.append(el('summary','Kutipan yang ditemukan · '+sources.length));for(const s of sources)list.append(el('li','['+s.ref+'] '+s.name+'\n'+s.quote+(s.truncated?' … [cuplikan]':'')));details.append(list);answer.append(details);
  }
  const verified=new Set(sources.map(s=>s.ref));
  if([...result.matchAll(/\[(B\d+:\d+)\]/g)].some(m=>!verified.has(m[1])))answer.append(el('p','Ada rujukan dalam jawaban yang tidak cocok dengan kutipan yang ditemukan. Jangan gunakan rujukan tersebut.','error'));
  const actions=el('div','','tools');
  const exportText=(timeline.length?'Kronologi sumber (lama → baru)\n'+timeline.map(s=>s.date+' ['+s.ref+'] '+s.quote).join('\n')+'\n\nCatatan AI:\n':'')+result+(sources.length?'\n\nKutipan yang ditemukan:\n'+sources.map(s=>'['+s.ref+'] '+s.name+' — '+s.quote).join('\n'):'');
  actions.append(button('Salin',async()=>{try{await navigator.clipboard.writeText(exportText);status('Jawaban disalin.')}catch{status('Tidak bisa menyalin otomatis. Gunakan tombol Word.',true)}}),button('Word',()=>download('Draf-Smith.docx',draftWord(exportText))),button('PDF',()=>{const printed=$('printArea');printed.replaceChildren(el('h1','Draf Smith'),el('p','Dihasilkan dengan bantuan AI · Perlu diperiksa sebelum digunakan'),el('pre',exportText));window.print();}));answer.append(actions);status('Selesai · diproses secara lokal');
 }catch(e){const why=e.name==='AbortError'?'Tugas dihentikan.':e.message;answer.append(el('p',why+(result?' Jawaban di atas belum selesai.':''),'error'));$('prompt').value=prompt;status(why,true);}
 finally{active=null;render();health();scroll();}
}
$('send').onclick=send;$('stop').onclick=()=>active?.abort();
$('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
health();render();


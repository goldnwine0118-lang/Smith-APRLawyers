import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {validate,runAgent} from './core.mjs';
const port=Number(process.env.SMITH_PORT||4175);
const base='http://127.0.0.1:'+Number(process.env.SMITH_OLLAMA_PORT||11434);
const model=process.env.SMITH_MODEL||'qwen2.5:3b';
if(!Number.isInteger(port)||port<1||port>65535||!(/^[a-z0-9][a-z0-9._/-]*(?::[a-z0-9._-]+)?$/i.test(model))||/cloud/i.test(model))throw Error('Gunakan model lokal dan port valid.');
const host='127.0.0.1:'+port;
const files=new Map([['/','index.html'],['/app.js','app.js'],['/app.css','app.css'],['/word.js','word.js']]);
const mime={html:'text/html',js:'text/javascript',css:'text/css'};
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const json=(res,code,data)=>{res.writeHead(code,{...headers,'content-type':'application/json'});res.end(JSON.stringify(data));};
async function read(req){
 if(req.headers['content-type']!=='application/json')throw Error('Format permintaan tidak valid.');
 let size=0;const parts=[];
 for await(const chunk of req){size+=chunk.length;if(size>3200000)throw Error('Paket terlalu besar.');parts.push(chunk)}
 return JSON.parse(Buffer.concat(parts));
}
async function installed(signal){
 const r=await fetch(base+'/api/tags',{signal:AbortSignal.any([signal,AbortSignal.timeout(3500)]),redirect:'error'});
 if(!r.ok)return false;
 const models=(await r.json()).models;
 const entry=models?.find(m=>m.name===model||m.model===model);
 return !!entry?.digest&&!entry.remote_model&&!entry.remote_host;
}
async function call(body,signal,onDelta){
 const r=await fetch(base+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal,redirect:'error'});
 if(!r.ok)throw Error('Model lokal tidak bisa menjalankan permintaan ini.');
 if(!body.stream)return r.json();
 let buffer='',done=false,count=0,decoder=new TextDecoder();
 function consume(line){
  if(!line.trim())return;
  const item=JSON.parse(line);
  if(item.error)throw Error('Model lokal berhenti sebelum selesai.');
  if(item.message?.content){
   count+=item.message.content.length;
   if(count>50000)throw Error('Jawaban melebihi batas.');
   onDelta(item.message.content);
  }
  if(item.done){if(item.done_reason==='length')throw Error('Jawaban mencapai batas panjang. Minta Smith melanjutkan dengan pertanyaan baru.');done=true}
 }
 for await(const block of r.body){
  buffer+=decoder.decode(block,{stream:true});
  if(buffer.length>1000000)throw Error('Respons model tidak valid.');
  let i;while((i=buffer.indexOf('\n'))>=0){consume(buffer.slice(0,i));buffer=buffer.slice(i+1)}
 }
 consume(buffer+decoder.decode());
 if(!done||!count)throw Error('Jawaban model kosong atau belum selesai.');
}
let busy=false;
http.createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
 const origin='http://'+host;
 if(req.headers.host!==host || (req.headers.origin&&req.headers.origin!==origin) || req.headers['sec-fetch-site']==='cross-site')return json(res,403,{error:'Akses lokal saja.'});
 const controller=new AbortController();
 res.on('close',()=>controller.abort());
 const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(180000)]);
 try{
  if(req.method==='GET'&&files.has(req.url)){
   const name=files.get(req.url),body=await readFile(new URL('./public/'+name,import.meta.url));
   res.writeHead(200,{...headers,'content-type':mime[name.split('.').pop()]+'; charset=utf-8'});
   return res.end(body);
  }
  if(req.method==='GET'&&req.url==='/api/health'){
   let ready=false;try{ready=await installed(signal)}catch{}
   return json(res,200,{ready,model});
  }
  if(req.method!=='POST'||req.url!=='/api/chat')return json(res,404,{error:'Halaman tidak ditemukan.'});
  if(req.headers.origin!==origin)return json(res,403,{error:'Buka Smith langsung pada perangkat ini.'});
  if(busy)return json(res,409,{error:'Smith sedang menjalankan satu tugas.'});
  let input;
  try{input=validate(await read(req))}catch(e){return json(res,400,{error:e instanceof SyntaxError?'Permintaan tidak valid.':e.message});}
  if(busy)return json(res,409,{error:'Smith sedang menjalankan satu tugas.'});
  busy=true;
  try{
   let ready=false;try{ready=await installed(signal)}catch{}
   if(!ready)return json(res,503,{error:'Model lokal belum siap. Tidak ada data yang dikirim ke layanan eksternal.'});
   res.writeHead(200,{...headers,'content-type':'application/x-ndjson; charset=utf-8'});
   res.flushHeaders();
   const emit=event=>{if(!res.destroyed)res.write(JSON.stringify(event)+'\n');};
   emit({type:'step',text:'Menjalankan model lokal'});
   try{await runAgent({...input,model,signal,emit,call});}catch(e){emit({type:'error',text:signal.aborted?'Tugas dihentikan atau melewati batas waktu.':e instanceof SyntaxError?'Model memberi respons tidak valid.':e.message});}
   res.end();
  }finally{busy=false}
 }catch{if(!res.headersSent)json(res,500,{error:'Smith tidak dapat memproses permintaan.'});else res.end();}
}).listen(port,'127.0.0.1',()=>console.log('Smith: http://'+host));


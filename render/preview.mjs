import http from 'node:http';
import { integrations } from '../netlify/lib/integration-registry.mjs';
export function createPreviewServer() {
  return http.createServer((req,res)=>{
    const headers={'cache-control':'no-store','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
    const reply=(code,type,body)=>{res.writeHead(code,{...headers,'content-type':type});res.end(req.method==='HEAD'?undefined:body)};
    if (!['GET','HEAD'].includes(req.method)) return reply(405,'text/plain','Method not allowed');
    const path=(req.url||'/').split('?')[0];
    if(path==='/healthz') return reply(200,'application/json',JSON.stringify({ok:true,mode:'isolated-preview',productionReady:false,databaseConnected:false,paidApiEnabled:false}));
    if(path==='/api/integrations') return reply(200,'application/json',JSON.stringify({mode:'candidate-registry',integrations:integrations.map(({id,name,category,mode,status})=>({id,name,category,mode,status}))}));
    if(path!=='/') return reply(404,'text/plain','Not found');
    const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const cards=integrations.map(x=>'<article><strong>'+esc(x.name)+'</strong><p>'+esc(x.category)+' · '+esc(x.mode)+'</p><small>Kandidat — belum aktif</small></article>').join('');
    return reply(200,'text/html; charset=utf-8','<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Smith 3.0 | Preview</title><style>body{background:#12161d;color:#e8e9eb;font:16px system-ui;margin:0}main{max-width:1000px;margin:auto;padding:32px 20px}h1{color:#d8b66b}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}article{border:1px solid #35404d;border-radius:12px;padding:16px}small,p{color:#b5bdc7}aside{border-left:3px solid #d8b66b;padding:12px;background:#212936}</style><main><h1>Smith 3.0 · APR Lawyers</h1><aside>Preview terisolasi. Tidak terhubung ke database, tidak menerima dokumen atau login, tidak memanggil API AI. Bukan aplikasi produksi.</aside><h2>Free-First Integration Registry</h2><section>'+cards+'</section></main></html>');
  });
}
if(process.argv[1] && import.meta.url===new URL('file://'+process.argv[1]).href){
 const server=createPreviewServer();server.listen(Number(process.env.PORT||10000),'0.0.0.0');
 process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
}

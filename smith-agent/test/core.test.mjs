import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {fingerprint,validate,evidence,dates,search,runAgent} from '../core.mjs';
const files=[{name:'Fiktif.txt',text:'2026-04-11 Pelunasan dicatat.\n2026-03-17 Pesanan diterima.\n2026-02-30 tanggal keliru.'}];
const messages=[{role:'user',content:'Susun kronologi.'}];
const input=()=>validate({messages,files,approved:fingerprint(files)});
test('approval is version-bound, roles untrusted',()=>{
 a.equal(input().files[0].id,'B1');
 a.throws(()=>validate({messages,files:[{...files[0],text:'Berubah'}],approved:fingerprint(files)}),/belum disetujui/);
 a.throws(()=>validate({messages:[{role:'system',content:'x'}],files:[]}),/tidak valid/);
});
test('literal search and valid sorted dates retain line IDs',()=>{
 const rows=evidence(input().files);
 a.deepEqual(dates(rows).map(r=>[r.date,r.ref]),[['2026-03-17','B1:2'],['2026-04-11','B1:1']]);
 a.equal(search(rows,'temukan pelunasan')[0].ref,'B1:1');
 a.deepEqual(search(rows,'tidakada'),[]);
});
test('only allowed tool executes; bounded plan and grounded streaming synthesis',async()=>{
 let calls=0;const events=[];
 await runAgent({...input(),messages:[{role:'user',content:'Telaah dokumen ini.'}],model:'fixture',emit:x=>events.push(x),call:async(body,sig,delta)=>{
  calls++;
  if(calls===1)return {message:{tool_calls:[{function:{name:'shell',arguments:{command:'no'}}},{function:{name:'susun_kronologi',arguments:{}}}]}};
  if(calls===2)return {message:{}};
  a.equal(body.stream,true);a.match(body.messages.at(-1).content,/B1:2/);a.ok(!JSON.stringify(body).includes('"name":"shell"'));
  delta('Kronologi ');delta('[B1:2]');
 }});
 a.equal(calls,3);a.deepEqual(events.filter(x=>x.type==='delta').map(x=>x.text),['Kronologi ','[B1:2]']);
 a.equal(events.find(x=>x.type==='sources').rows.length,2);a.equal(events.at(-1).type,'done');
});
test('one chat with no files requires no tool round',async()=>{
 let c=0;await runAgent({messages,files:[],model:'fixture',emit:()=>{},call:async(body,sig,delta)=>{c++;a.equal(body.stream,true);a.equal(body.tools,undefined);delta('Halo');}});a.equal(c,1);
});

test('explicit chronology returns evidence before inference in one model request',async()=>{
 const events=[];let count=0;
 await runAgent({...input(),model:'fixture',emit:x=>events.push(x),call:async(body,sig,delta)=>{
  count++;a.equal(body.stream,true);a.equal(events.at(-1).type,'timeline');delta('Draf');
 }});
 a.equal(count,1);a.deepEqual(events.find(e=>e.type==='timeline').rows.map(r=>r.ref),['B1:2','B1:1']);
});

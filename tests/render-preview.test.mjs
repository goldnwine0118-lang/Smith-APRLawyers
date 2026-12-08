import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreviewServer } from '../render/preview.mjs';
test('isolated preview exposes only read-only catalog and health',async()=>{
 const s=createPreviewServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+s.address().port;
 try{const h=await fetch(base+'/healthz');assert.equal(h.status,200);assert.equal((await h.json()).productionReady,false);
 const c=await (await fetch(base+'/api/integrations')).json();assert.equal(c.integrations.length,27);assert.ok(c.integrations.every(x=>x.status==='candidate'));
 assert.equal((await fetch(base+'/.netlify/functions/smith-background',{method:'POST'})).status,405);
 assert.equal((await fetch(base+'/unknown')).status,404);
 const home=await fetch(base);assert.equal(home.status,200);assert.match(await home.text(),/Preview terisolasi/);assert.equal(home.headers.get('x-frame-options'),'DENY');
 }finally{await new Promise(r=>s.close(r))}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreeSupportRouter, FREE_CANDIDATES} from '../tools/smith-hybrid/free-support.mjs';
const messages=[{role:'user',content:'data sintetis 2+2'}];
const publicTask={messages,classification:'public-synthetic',mode:'free-support'};
const now=()=>1_000_000;
const proof=async(provider,model)=>({provider,model,plan:'free',paidFallbackDisabled:true,hardNoOverage:true,maxAdditionalCostRupiah:0,checkedAt:now(),remainingRequests:1});
const local={chat:async()=>({provider:'local',content:'4'})};
const ok=()=>new Response(JSON.stringify({choices:[{message:{content:'4'}}]}),{status:200});
test('confidential and unknown classifications never consult cloud',async()=>{let called=0;const r=createFreeSupportRouter({local,secrets:{OPENROUTER_API_KEY:'mock-local-fixture'},verifyFreeAccount:async()=>{called++;return null},fetchImpl:async()=>{throw Error('unexpected')}});assert.equal((await r.chat({messages,mode:'free-support'})).provider,'local');assert.equal((await r.chat({messages,classification:'unknown',mode:'free-support'})).provider,'local');assert.equal(called,0)});
test('default local-first and no secret or proof always default to local',async()=>{const r=createFreeSupportRouter({local,secrets:{OPENROUTER_API_KEY:'mock'},fetchImpl:async()=>{throw Error('unsafe')}});assert.equal((await r.chat(publicTask)).provider,'local');assert.equal((await r.chat({messages})).provider,'local')});
test('reject paid plan, stale proof, depleted quota, nonzero cost, paid fallback',async()=>{for(const invalid of [{plan:'paid'},{checkedAt:0},{remainingRequests:0},{maxAdditionalCostRupiah:1},{paidFallbackDisabled:false},{hardNoOverage:false},{hardNoOverage:undefined}]){const r=createFreeSupportRouter({local,secrets:{OPENROUTER_API_KEY:'mock'},now,verifyFreeAccount:async(p,m)=>({...await proof(p,m),...invalid}),fetchImpl:async()=>{throw Error('unsafe')}});assert.equal((await r.chat(publicTask)).provider,'local')}});
test('OpenRouter sends fixed free router plus zero-price and data collection deny',async()=>{const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets:{OPENROUTER_API_KEY:'mock-openrouter'},fetchImpl:async(url,o)=>{assert.equal(url,FREE_CANDIDATES.openrouter.endpoint);assert.equal(o.headers.authorization,'Bearer mock-openrouter');assert.equal(o.redirect,'error');let j=JSON.parse(o.body);assert.equal(j.model,'openrouter/free');assert.deepEqual(j.provider.max_price,{prompt:0,completion:0,request:0});assert.equal(j.provider.data_collection,'deny');return ok()}});assert.equal((await r.chat(publicTask)).provider,'openrouter')});
test('429/402/503 fall back across verified free providers then local',async()=>{let used=[];const secrets={OPENROUTER_API_KEY:'mock-router',GROQ_API_KEY:'mock-groq',GEMINI_API_KEY:'mock-gemini',CLOUDFLARE_API_TOKEN:'mock-cf',CLOUDFLARE_ACCOUNT_ID:'b'.repeat(32),CLASSAI_API_KEY:'mock-classai'};const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets,fetchImpl:async(url,opts)=>{used.push([url,opts.headers.authorization]);return new Response('unavailable',{status:429})}});assert.equal((await r.chat(publicTask)).provider,'local');assert.equal(used.length,4);assert.deepEqual(used.slice(0,3).map(x=>x[0]),['https://openrouter.ai/api/v1/chat/completions','https://api.groq.com/openai/v1/chat/completions','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions']);assert.match(used[3][0],/^https:\/\/api.cloudflare.com\/client\/v4\/accounts\/b{32}\/ai\/v1\/chat\/completions$/);assert.deepEqual(used.map(x=>x[1]),['Bearer mock-router','Bearer mock-groq','Bearer mock-gemini','Bearer mock-cf']);assert.ok(used.every(x=>!x[0].includes('classai')))});
test('Classai cannot be activated with unverified credits',async()=>{const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets:{CLASSAI_API_KEY:'mock'},fetchImpl:async()=>{throw Error('unsafe')}});assert.equal((await r.chat(publicTask)).provider,'local')});
test('uncertain outcome is not repeated or routed elsewhere',async()=>{let calls=0;const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets:{OPENROUTER_API_KEY:'mock',GROQ_API_KEY:'mock'},fetchImpl:async()=>{calls++;throw Error('timeout')}});await assert.rejects(r.chat(publicTask),/uncertain/);assert.equal(calls,1)});
test('concurrent identical public request is deduplicated',async()=>{let calls=0;const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets:{GROQ_API_KEY:'mock'},fetchImpl:async()=>{calls++;await new Promise(r=>setTimeout(r,25));return ok()}});assert.deepEqual(await Promise.all([r.chat(publicTask),r.chat(publicTask)]),[{provider:'groq',model:'openai/gpt-oss-120b',content:'4',usage:null},{provider:'groq',model:'openai/gpt-oss-120b',content:'4',usage:null}]);assert.equal(calls,1)});

test('different concurrent requests cannot reuse the same one-request proof',async()=>{
  let calls=0;
  const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets:{GROQ_API_KEY:'mock'},fetchImpl:async()=>{calls++;await new Promise(r=>setTimeout(r,20));return ok()}});
  const results=await Promise.all([r.chat(publicTask),r.chat({...publicTask,messages:[{role:'user',content:'data sintetis 3+3'}]})]);
  assert.equal(calls,1);
  assert.deepEqual(results.map(x=>x.provider).sort(),['groq','local']);
});

test('a later proof cannot replenish a consumed reservation in the same pilot router',async()=>{
  let calls=0,clock=now();
  const r=createFreeSupportRouter({local,now:()=>clock,verifyFreeAccount:async(p,m)=>({...await proof(p,m),checkedAt:clock}),secrets:{GROQ_API_KEY:'mock'},fetchImpl:async()=>{calls++;return ok()}});
  assert.equal((await r.chat(publicTask)).provider,'groq');
  clock++;
  assert.equal((await r.chat(publicTask)).provider,'local');
  assert.equal(calls,1);
});

test('an uncertain attempt keeps its reservation consumed',async()=>{
  let calls=0;
  const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets:{GROQ_API_KEY:'mock'},fetchImpl:async()=>{calls++;throw Error('timeout')}});
  await assert.rejects(r.chat(publicTask),/uncertain/);
  assert.equal((await r.chat(publicTask)).provider,'local');
  assert.equal(calls,1);
});

test('a valid zero-remaining snapshot prevents later stale positive admissions',async()=>{
  let remainingRequests=0, calls=0;
  const r=createFreeSupportRouter({local,now,verifyFreeAccount:async(p,m)=>({...await proof(p,m),remainingRequests}),secrets:{GROQ_API_KEY:'mock'},fetchImpl:async()=>{calls++;return ok()}});
  assert.equal((await r.chat(publicTask)).provider,'local');
  remainingRequests=3;
  assert.equal((await r.chat(publicTask)).provider,'local');
  assert.equal(calls,0);
});
test('exhausting one provider does not consume independently verified fallback capacity',async()=>{
  let calls=[];
  const r=createFreeSupportRouter({local,now,verifyFreeAccount:proof,secrets:{OPENROUTER_API_KEY:'mock-r',GROQ_API_KEY:'mock-g'},fetchImpl:async(url)=>{calls.push(url);return ok()}});
  assert.equal((await r.chat(publicTask)).provider,'openrouter');
  assert.equal((await r.chat(publicTask)).provider,'groq');
  assert.equal((await r.chat(publicTask)).provider,'local');
  assert.equal(calls.length,2);
});

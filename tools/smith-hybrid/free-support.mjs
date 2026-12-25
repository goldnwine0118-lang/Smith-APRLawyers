// Pilot policy adapter. No cloud calls are enabled unless an account-verifier
// explicitly proves an eligible free account for the exact model. Not used by production.
import { createLocalRouter } from './router.mjs';
import { createHash } from 'node:crypto';
export const FREE_CANDIDATES = Object.freeze({
  openrouter: Object.freeze({ model:'openrouter/free', key:'OPENROUTER_API_KEY', endpoint:'https://openrouter.ai/api/v1/chat/completions', docs:'https://openrouter.ai/docs/faq' }),
  groq: Object.freeze({ model:'openai/gpt-oss-120b', key:'GROQ_API_KEY', endpoint:'https://api.groq.com/openai/v1/chat/completions', docs:'https://console.groq.com/docs/rate-limits' }),
  gemini: Object.freeze({ model:'gemini-3.5-flash-lite', key:'GEMINI_API_KEY', endpoint:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', docs:'https://aistudio.google.com/docs/pricing' }),
  cloudflare: Object.freeze({ model:'@cf/openai/gpt-oss-20b', key:'CLOUDFLARE_API_TOKEN', docs:'https://developers.cloudflare.com/workers-ai/platform/pricing/' }),
  classai: Object.freeze({ model:null, key:'CLASSAI_API_KEY', docs:'https://router.classai.id/dashboard/paket', blocked:'existing package and owner cost approval not verified' })
});
const order=['openrouter','groq','gemini','cloudflare'];
export function createFreeSupportRouter({
  local=createLocalRouter(), fetchImpl=fetch, secrets={}, verifyFreeAccount=async()=>null, now=Date.now
}={}) {
  const active=new Map();
  // Conservative single-process pilot admission budget. Never restore capacity
  // from later snapshots or failed/uncertain HTTP requests. Provider-side hard
  // no-overage controls remain mandatory; this is not a distributed ledger.
  const remainingByProvider=new Map();
  async function dispatch(messages,maxTokens,classification,mode) {
    // Unknown or confidential never leaves localhost. Classification is supplied
    // by a trusted caller for synthetic/public data, not inferred from text.
    if (classification !== 'public-synthetic' || mode !== 'free-support') return local.chat({messages,maxTokens});
    for (const provider of order) {
      const c=FREE_CANDIDATES[provider];
      const key=secrets[c.key];
      if(typeof key !== 'string'||!key) continue;
      let proof;
      try { proof=await verifyFreeAccount(provider,c.model); } catch { continue; }
      if (!proof || proof.provider!==provider || proof.model!==c.model ||
          proof.plan!=='free' || proof.paidFallbackDisabled!==true || proof.hardNoOverage!==true ||
          proof.maxAdditionalCostRupiah!==0 || !Number.isFinite(proof.checkedAt) ||
          now()-proof.checkedAt>900000 || proof.checkedAt>now() ||
          !Number.isSafeInteger(proof.remainingRequests)||proof.remainingRequests<0) continue;
      let endpoint=c.endpoint;
      if(provider==='cloudflare'){
        const id=secrets.CLOUDFLARE_ACCOUNT_ID;
        if(typeof id!=='string'||!/^[a-f0-9]{32}$/i.test(id))continue;
        endpoint=`https://api.cloudflare.com/client/v4/accounts/${id}/ai/v1/chat/completions`;
      }
      // No await between reading and decrementing; distinct concurrent prompts
      // cannot reuse the same proof in this router instance. New snapshots may
      // reduce, but never increase, the remaining process-local budget.
      const remaining=Math.min(remainingByProvider.get(provider)??proof.remainingRequests,proof.remainingRequests);
      remainingByProvider.set(provider,remaining);
      if(remaining<=0)continue;
      remainingByProvider.set(provider,remaining-1);
      const payload={model:c.model,messages,max_tokens:maxTokens,stream:false,temperature:0};
      if(provider==='openrouter') payload.provider={max_price:{prompt:0,completion:0,request:0},data_collection:'deny'};
      // Never substitute expensive model IDs or alternate endpoints; no forwarding
      // of provider keys to localhost or another provider, and redirects disabled.
      let response;
      try { response=await fetchImpl(endpoint,{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(60_000),redirect:'error'}); }
      catch { throw new Error('Cloud request outcome uncertain; no duplicate attempt'); }
      if([401,402,403,404,429,503].includes(response.status)){await response.body?.cancel();continue;}
      if(!response.ok) throw new Error(`Cloud request rejected HTTP ${response.status}; no automatic retry`);
      const j=await response.json();
      if (typeof j.choices?.[0]?.message?.content!=='string')throw new Error('Provider returned no text; no duplicate request');
      // OpenRouter returns the selected model; the free-only router's hard price cap
      // and account verifier are admission controls. Do not infer billing from token count.
      return {provider,model:j.model??c.model,content:j.choices[0].message.content,usage:j.usage??null};
    }
    return local.chat({messages,maxTokens});
  }
  return Object.freeze({
    async chat({messages,maxTokens=128,classification='confidential',mode='local-first'}={}) {
      if (!Array.isArray(messages)||!messages.length||messages.length>24||messages.some(x=>!x||!['user','assistant','system'].includes(x.role)||typeof x.content!=='string'||Object.keys(x).some(k=>!['role','content'].includes(k)))||!Number.isInteger(maxTokens)||maxTokens<1||maxTokens>512||Buffer.byteLength(JSON.stringify(messages))>16000) throw new Error('Invalid or oversize text request');
      const key=createHash('sha256').update(JSON.stringify({messages,maxTokens,classification,mode})).digest('hex');
      if(active.has(key))return active.get(key);
      if(active.size>=2)throw new Error('Support router busy');
      const job=dispatch(messages,maxTokens,classification,mode);
      active.set(key,job);
      try{return await job;}finally{active.delete(key);}
    }
  });
}

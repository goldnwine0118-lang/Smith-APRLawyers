import { createHash } from 'node:crypto';
const allowedModels = new Set(['smith-local']);
export function createLocalRouter({base = 'http://127.0.0.1:11436/v1', fetchImpl = fetch, timeoutMs = 120_000, apiKey = process.env.SMITH_LOCAL_API_KEY} = {}) {
  const url = new URL(base);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.search || url.hash || url.pathname !== '/v1') throw new Error('Loopback OpenAI endpoint required');
  const pending = new Map();
  return {
    policy: Object.freeze({cloudEnabled:false, budgetRupiah:0, persistentCache:false}),
    async chat({messages, model = 'smith-local', maxTokens = 128} = {}) {
      if (!allowedModels.has(model)) throw new Error('Model unavailable under zero-credit policy');
      if (!Array.isArray(messages) || messages.length === 0 || messages.length > 24 || messages.some(m=>!m || !['user','assistant','system'].includes(m.role) || typeof m.content !== 'string' || Object.keys(m).some(k=>!['role','content'].includes(k)))) throw new Error('Invalid text messages');
      if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 512) throw new Error('maxTokens outside safe bounds');
      const payload = JSON.stringify({model,messages,max_tokens:maxTokens,temperature:0,stream:false});
      // Deliberately reject oversize inputs instead of silently truncating evidence.
      if (Buffer.byteLength(payload) > 16_384) throw new Error('Input exceeds local pilot limit; retrieve relevant passages first');
      const key = createHash('sha256').update(payload).digest('hex');
      if (pending.has(key)) return pending.get(key);
      if (pending.size >= 2) throw new Error('Local model busy');
      const run = (async()=>{
        for(let attempt=0;attempt<2;attempt++){
          const response=await fetchImpl(`${base}/chat/completions`, {method:'POST',headers:{'content-type':'application/json',...(apiKey?{authorization:`Bearer ${apiKey}`}:{})},body:payload,signal:AbortSignal.timeout(timeoutMs),redirect:'error'});
          // Only explicit HTTP capacity rejection; no retry after uncertain transport timeout.
          if ([429,503].includes(response.status) && attempt===0) {await response.body?.cancel(); await new Promise(r=>setTimeout(r,250)); continue;}
          if (!response.ok) throw new Error(`Local model HTTP ${response.status}`);
          const data=await response.json();
          if(typeof data.choices?.[0]?.message?.content !== 'string') throw new Error('Local model returned no text');
          return {provider:'local',content:data.choices[0].message.content,usage:data.usage??null};
        }
      })();
      pending.set(key,run);
      try{return await run;}finally{pending.delete(key);}
    }
  };
}

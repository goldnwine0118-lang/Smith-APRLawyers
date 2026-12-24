#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
valid_port || exit 1
# Synthetic prompt only; output token usage/timing, no credentials.
URL="$(local_url)/v1/chat/completions" node --input-type=module - <<'JS'
const start=performance.now();
const r=await fetch(process.env.URL,{method:'POST',headers:{'content-type':'application/json',...(process.env.SMITH_LOCAL_API_KEY?{authorization:'Bearer '+process.env.SMITH_LOCAL_API_KEY}:{})},body:JSON.stringify({model:'smith-local',messages:[{role:'user',content:'Jawab dalam bahasa Indonesia: 2 + 3 = berapa? Sebutkan hanya angkanya.'}],max_tokens:48,temperature:0,stream:false}),signal:AbortSignal.timeout(120000),redirect:'error'});
if(!r.ok) throw new Error(`HTTP ${r.status}`);
const j=await r.json(); console.log(JSON.stringify({answer:j.choices?.[0]?.message?.content,usage:j.usage,elapsed_ms:Math.round(performance.now()-start),timings:j.timings}));
JS

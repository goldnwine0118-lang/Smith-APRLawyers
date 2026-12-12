import http from 'node:http';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
http.createServer(async(req,res)=>{
 if(req.url==='/api/tags')return res.end(JSON.stringify({models:[{name:'qwen2.5:3b',digest:'synthetic-fixture'},{name:'external:3b',digest:'fixture',remote_model:'external'}]}));
 if(req.url!=='/api/chat')return res.writeHead(404).end();
 const parts=[];for await(const c of req)parts.push(c);
 const body=JSON.parse(Buffer.concat(parts));
 if(!body.stream)return res.end(JSON.stringify({message:body.messages.some(m=>m.role==='tool')?{}:{role:'assistant',tool_calls:[{function:{name:'susun_kronologi',arguments:{}}}]}}));
 res.writeHead(200,{'content-type':'application/x-ndjson'});
 res.write(JSON.stringify({message:{content:'Kronologi fiktif: '}})+'\n');
 await delay(280);
 const content=body.messages.some(m=>m.role==='system'&&m.content.includes('B1:2'))?'konfirmasi [B1:2], pembayaran [B1:3], penyerahan [B1:1].':'draf uji.';
 res.end(JSON.stringify({message:{content},done:true,done_reason:'stop'})+'\n');
}).listen(Number(process.env.FIXTURE_PORT||14134),'127.0.0.1');

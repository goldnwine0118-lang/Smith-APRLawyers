const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const a=require('node:assert').strict;
const http='http://127.0.0.1:4175';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const outside=[],errors=[];page.on('request',r=>{if(!r.url().startsWith(http)&&!r.url().startsWith('blob:'))outside.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
  await page.goto(http);
  await page.getByRole('button',{name:/qwen.*Lokal/}).waitFor();
  a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole('button',{name:/Susun kronologi/}).click();
  await page.getByRole('button',{name:/Kirim/}).click();
  await page.getByText('Setujui paket bukti untuk dipakai Smith.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Setujui paket'}).click();
  await page.getByText('Paket disetujui',{exact:true}).waitFor();
  await page.getByRole('button',{name:/Kirim/}).click();
  await page.getByText('Kronologi fiktif: ',{exact:true}).waitFor();
  await page.getByText('konfirmasi [B1:2]',{exact:false}).waitFor();
  await page.getByText('Kutipan yang ditemukan · 3',{exact:true}).click();
  await page.getByText(/\[B1:2\].*Contoh-fiktif/).waitFor();
  const [d]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Word'}).click()]);a.equal(d.suggestedFilename(),'Draf-Smith.docx');
  await d.saveAs('/tmp/Smith-Agent-test.docx');
  await page.evaluate(()=>{window.print=()=>{};});
  await page.getByRole('button',{name:'PDF',exact:true}).click();
  await page.emulateMedia({media:'print'});
  await page.locator('#printArea h1').waitFor();
  const pdf=await page.pdf({path:'/tmp/Smith-Agent-test.pdf'});a.equal(pdf.subarray(0,4).toString(),'%PDF');
  await page.emulateMedia({media:'screen'});

  await page.getByRole('button',{name:'Hapus'}).click();
  await page.locator('#files').setInputFiles({name:'tambahan.txt',mimeType:'text/plain',buffer:Buffer.from('2026-11-12 isi baru')});
  await page.getByText('Paket belum disetujui',{exact:true}).waitFor();
  await page.getByRole('button',{name:/Percakapan baru/}).click();
  await page.locator('#prompt').fill('Tulis contoh draf');await page.getByRole('button',{name:/Kirim/}).click();
  await page.getByRole('button',{name:'Hentikan'}).click();
  await page.getByText('Tugas dihentikan.',{exact:true}).first().waitFor();
  a.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
  a.deepEqual(outside,[]);a.deepEqual(errors,[]);
  const cross=await fetch(http+'/api/chat',{method:'POST',headers:{origin:'https://untrusted.invalid','content-type':'application/json'},body:'{}'});
  a.equal(cross.status,403);
  console.log('Chromium 390 px: streaming, approval, citations, download, cancellation, isolation, and no storage passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

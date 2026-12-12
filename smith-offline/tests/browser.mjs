import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']})
try{
const ctx=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:375,height:850}})
const page=await ctx.newPage()
const external=[]
const errors=[]
page.on('request',r=>{if(/^https?:/i.test(r.url()))external.push(r.url())})
page.on('pageerror',e=>errors.push(e.message))
await page.goto(pathToFileURL(resolve('dist/Smith-Offline.html')).href)
await page.locator('#case-name').fill('Simulasi <script>test</script>')
await page.getByRole('button',{name:'Buat perkara'}).click()
assert.match(await page.locator('#title').innerText(),/<script>test<\/script>/)
await page.locator('[name=date]').fill('2026-12-01')
await page.locator('[name=category]').selectOption('Keterangan')
await page.locator('[name=source]').fill('Sumber uji')
await page.locator('[name=note]').fill('Kronologi uji')
await page.getByRole('button',{name:'Tambah catatan'}).click()
await page.locator('#evidence').setInputFiles([{name:'bukti.txt',mimeType:'text/plain',buffer:Buffer.from('Bukti dummy')},{name:'scan.pdf',mimeType:'application/pdf',buffer:Buffer.from('mock')}])
await page.getByText('Format belum didukung',{exact:false}).first().waitFor()
assert.equal(await page.locator('#approve').isDisabled(),true)
await page.locator('#files li').filter({hasText:'scan.pdf'}).getByRole('button',{name:'Keluarkan berkas'}).click()
await page.getByRole('checkbox',{name:'Saya telah meninjau berkas asli.'}).check()
await page.locator('#approve').click()
await page.getByText('Disetujui · revisi',{exact:false}).first().waitFor()
const dl=page.waitForEvent('download')
await page.locator('#json').click()
const downloaded=await dl
const receipt=JSON.parse(await readFile(await downloaded.path(),'utf8'))
assert.equal(receipt.kind,'Ringkasan manual, bukan analisis AI')
assert.equal(receipt.events[0].source,'Sumber uji')
assert.equal(receipt.files[0].name,'bukti.txt')
assert.doesNotMatch(JSON.stringify(receipt),/Bukti dummy/)
const wd=page.waitForEvent('download')
await page.locator('#word').click()
const word=await wd
assert.match(word.suggestedFilename(),/\.docx$/)
execFileSync('python3',['-c',`import sys,zipfile,xml.etree.ElementTree as E
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 for name in z.namelist(): E.fromstring(z.read(name))
 root=E.fromstring(z.read('word/document.xml'))
 text=' '.join(root.itertext())
 assert '<script>test</script>' in text
 assert 'Kronologi uji' in text
 assert 'Bukti dummy' not in text
`,await word.path()])

await page.evaluate(()=>{window.print=()=>{document.body.dataset.printCalled='true'}})
await page.locator('#pdf').click()
await page.locator('body[data-print-called=true]').waitFor({state:'attached'})
await page.emulateMedia({media:'print'})
assert.equal(await page.locator('#report').isVisible(),true)
assert.match(await page.locator('#report').innerText(),/bukti.txt/)
const pdf=await page.pdf({format:'A4'})
assert.equal(pdf.subarray(0,4).toString(),'%PDF')
await page.emulateMedia({media:'screen'})
await page.getByRole('checkbox',{name:'Saya telah meninjau berkas asli.'}).uncheck()
assert.equal(await page.locator('#json').isDisabled(),true)
await page.locator('#case-name').fill('Perkara Dummy B')
await page.getByRole('button',{name:'Buat perkara'}).click()
assert.equal(await page.locator('#files li').count(),0)
assert.equal(await page.locator('#events li').count(),0)
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true)
assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
await page.reload()
assert.equal(await page.locator('#active').isVisible(),false)
assert.deepEqual(external,[])
assert.deepEqual(errors,[])
console.log('Browser OK: file offline, 375px, 2 perkara, ekspor JSON, DOCX, cetak PDF, persetujuan batal, tanpa jaringan atau penyimpanan browser.')
}finally{await browser.close()}

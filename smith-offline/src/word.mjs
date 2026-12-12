const wordMime='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const encoder=new TextEncoder()
const xml=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))
function crc32(data){
  let crc=-1
  for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^(-(crc&1)&0xedb88320)}
  return (crc^-1)>>>0
}
function zipStore(files){
  const local=[],central=[]
  let offset=0,centralSize=0
  const put=(bytes,index,num,n=2)=>{const view=new DataView(bytes.buffer);n===2?view.setUint16(index,num,true):view.setUint32(index,num,true)}
  for(const [path,content] of Object.entries(files)){
    const name=encoder.encode(path),data=encoder.encode(content),crc=crc32(data)
    const a=new Uint8Array(30+name.length)
    put(a,0,0x04034b50,4);put(a,4,20);put(a,12,33);put(a,14,crc,4);put(a,18,data.length,4);put(a,22,data.length,4);put(a,26,name.length);a.set(name,30)
    local.push(a,data)
    const b=new Uint8Array(46+name.length)
    put(b,0,0x02014b50,4);put(b,4,20);put(b,6,20);put(b,14,33);put(b,16,crc,4);put(b,20,data.length,4);put(b,24,data.length,4);put(b,28,name.length);put(b,42,offset,4);b.set(name,46)
    central.push(b);centralSize+=b.length;offset+=a.length+data.length
  }
  const end=new Uint8Array(22)
  put(end,0,0x06054b50,4);put(end,8,central.length);put(end,10,central.length);put(end,12,centralSize,4);put(end,16,offset,4)
  return new Blob([...local,...central,end],{type:wordMime})
}
export function receiptWord(r){
  const p=(text,style='')=>String(text).split(/\r?\n/).map(line=>'<w:p><w:pPr><w:spacing w:after="120"/></w:pPr><w:r>'+style+'<w:t xml:space="preserve">'+xml(line)+'</w:t></w:r></w:p>').join('')
  const heading='<w:rPr><w:b/><w:sz w:val="28"/></w:rPr>'
  const normal='<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr>'
  const intro=p(r.title,'<w:rPr><w:b/><w:sz w:val="42"/></w:rPr>')+p(r.kind,normal)+p('Revisi '+r.revision+' · '+r.at,normal)+p('Sidik paket: '+r.fingerprint,normal)
  const events=p('Kronologi',heading)+r.events.map(e=>p(e.date+' · '+e.category,heading)+p('Sumber: '+e.source,normal)+p(e.note,normal)).join('')
  const files=p('Daftar bukti',heading)+r.files.map(f=>p(f.name+' · '+f.size+' byte · '+f.status,normal)+p('SHA-256: '+f.sha256,normal)).join('')
  return zipStore({
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml':'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+intro+events+files+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>'
  })
}

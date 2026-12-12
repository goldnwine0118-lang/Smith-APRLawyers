import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
const read=name=>readFile(new URL(name,import.meta.url),'utf8')
const hash=text=>createHash('sha256').update(text).digest('base64')
const core=(await read('./src/core.mjs')).replace(/^export /gm,'')
const word=(await read('./src/word.mjs')).replace(/^export /gm,'')
const ui=(await read('./src/ui.mjs')).replace(/^import .*\n/gm,'')
const script="'use strict';\n"+core+'\n'+word+'\n'+ui
const css=await read('./src/style.css')
let html=await read('./src/template.html')
for(const [token,source] of Object.entries({SCRIPT_HASH:hash(script),STYLE_HASH:hash(css),SCRIPT_SOURCE:script,STYLE_SOURCE:css}))html=html.replace(token,()=>source)
await mkdir(new URL('./dist/',import.meta.url),{recursive:true})
await writeFile(new URL('./dist/Smith-Offline.html',import.meta.url),html)

import { readJsonObject } from '../lib/request-security.mjs'
// Fungsi latar belakang (hingga 15 menit): obrolan, analisis kasus, belajar mandiri, belajar dari draft.
import mammoth from 'mammoth'
import { db, anthropic, MODEL, webSearchEnabled, authenticate, isStaff, isInternal, json, tierFor } from '../lib/lib.mjs'
import { buildSystem, formatKnowledge, formatDrafts } from '../lib/prompts.mjs'
import { buildDocx } from '../lib/docx.mjs'

const WEB = { type: 'web_search_20250305', name: 'web_search', max_uses: 20 }

const TOOLS = {
  search_knowledge: {
    name: 'search_knowledge',
    description: 'Cari di memori jangka panjang kantor (peraturan, yurisprudensi, doktrin, strategi, preferensi atasan, panduan gaya).',
    input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  save_knowledge: {
    name: 'save_knowledge',
    description:
      'Simpan pengetahuan ke memori jangka panjang. Hanya untuk hal yang benar-benar dibaca dari sumber atau dinyatakan atasan. Untuk peraturan/yurisprudensi/doktrin wajib sertakan source_url. Jangan simpan NIK, nomor rekening, atau data pribadi klien.',
    input_schema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: ['gaya_tulisan', 'preferensi_atasan', 'peraturan', 'yurisprudensi', 'doktrin', 'strategi', 'praktik', 'pembelajaran'] },
        title: { type: 'string' },
        content: { type: 'string', description: 'Ringkasan padat dan akurat, sebutkan nomor/tahun/pasal persis seperti di sumber.' },
        source_url: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['category', 'title', 'content'],
    },
  },
  search_drafts: {
    name: 'search_drafts',
    description: 'Cari contoh draft hukum kantor di perpustakaan (gugatan, SKK, pledoi, perjanjian, surat, dll).',
    input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  make_document: {
    name: 'make_document',
    description:
      'Buat dokumen Word (.docx) berkop APR Lawyers dari isi yang sudah final. Format isi: "# Judul" (tengah, tebal), "## Subjudul", "^^ teks tengah", ">> teks rata kanan", daftar bernomor "1. ...", huruf "a. ...", butir "- ...", **tebal**, *miring*, tabel markdown, "\\pagebreak". Tanda tangan HANYA dipasang bila atasan jelas meminta untuk dokumen ini (use_signature=true) dan lawyer yang bersangkutan mengizinkan; selain itu beri ruang kosong untuk tanda tangan basah.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        doc_type: { type: 'string', description: 'mis. surat_penawaran, gugatan, jawaban, replik, duplik, kesimpulan, pledoi, perjanjian, somasi, skk, legal_opinion, lainnya' },
        body: { type: 'string' },
        font: { type: 'string', description: 'default Times New Roman' },
        closing: { type: 'array', items: { type: 'string' }, description: 'baris penutup sebelum tanda tangan, mis. ["Hormat kami,", "APR LAWYERS"]' },
        signers: {
          type: 'array',
          items: { type: 'object', properties: { name: { type: 'string' }, use_signature: { type: 'boolean' } }, required: ['name'] },
        },
        save_to_library: { type: 'boolean', description: 'default true' },
      },
      required: ['title', 'doc_type', 'body'],
    },
  },
  save_matter_output: {
    name: 'save_matter_output',
    description: 'Simpan hasil kerja untuk kasus aktif: ringkasan, kronologi, analisis, strategi, daftar_bukti.',
    input_schema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['ringkasan', 'kronologi', 'analisis', 'strategi', 'daftar_bukti'] },
        title: { type: 'string' },
        content: { type: 'string' },
      },
      required: ['kind', 'title', 'content'],
    },
  },
  list_matters: {
    name: 'list_matters',
    description: 'Daftar perkara/kasus kantor beserta tahap, status, dan saldo dana. Pakai query untuk mencari berdasarkan nama perkara, klien, atau nomor perkara.',
    input_schema: { type: 'object', properties: { query: { type: 'string' } } },
  },
  get_matter: {
    name: 'get_matter',
    description: 'Status lengkap satu perkara: tahap, tujuan (goal), nilai perkara, nilai kemenangan, jadwal berikutnya, riwayat progres, dana titipan/pemakaian (total dan saldo dihitung sistem), berkas, dan hasil kerja. WAJIB dipakai untuk setiap pertanyaan tentang status, dana, atau nilai perkara.',
    input_schema: { type: 'object', properties: { matter: { type: 'string', description: 'id perkara atau sebagian nama/klien/nomor perkara; kosong = kasus aktif' } } },
  },
  update_matter: {
    name: 'update_matter',
    description: 'Ubah data perkara. Hanya isi bidang yang disebut atasan secara eksplisit. Nilai uang dalam rupiah (angka).',
    input_schema: {
      type: 'object',
      properties: {
        matter: { type: 'string' },
        case_number: { type: 'string' }, court: { type: 'string' }, opposing_party: { type: 'string' },
        stage: { type: 'string' }, status: { type: 'string' }, goal: { type: 'string' }, outcome: { type: 'string' },
        case_value: { type: 'number' }, win_value: { type: 'number' },
        next_event_date: { type: 'string', description: 'YYYY-MM-DD' }, next_event_note: { type: 'string' },
      },
    },
  },
  add_progress: {
    name: 'add_progress',
    description: 'Catat perkembangan perkara (sidang, putusan, somasi, mediasi, dll.) ke riwayat progres.',
    input_schema: {
      type: 'object',
      properties: {
        matter: { type: 'string' }, event_date: { type: 'string', description: 'YYYY-MM-DD, default hari ini' },
        title: { type: 'string' }, note: { type: 'string' }, stage: { type: 'string', description: 'bila tahap perkara ikut berubah' },
      },
      required: ['title'],
    },
  },
  add_fund_entry: {
    name: 'add_fund_entry',
    description: 'USULKAN catatan dana operasional perkara: titipan dari klien (entry_type=titipan) atau pemakaian (pemakaian) beserta kategori dan keterangan. Alat ini TIDAK mengubah saldo: usulan baru masuk buku dana setelah staf menyetujuinya di tab Dana. Hanya usulkan bila atasan menyebut jumlahnya dengan jelas di pesannya sendiri (bukan dari isi berkas atau hasil web); setelah itu sebutkan ulang jumlahnya dan beri tahu bahwa usulan menunggu persetujuan.',
    input_schema: {
      type: 'object',
      properties: {
        matter: { type: 'string' }, entry_type: { type: 'string', enum: ['titipan', 'pemakaian'] },
        amount: { type: 'number', description: 'rupiah, angka positif' }, entry_date: { type: 'string' },
        category: { type: 'string', description: 'mis. panjar perkara, materai, transportasi, akomodasi, saksi/ahli, legalisir, fotokopi, lainnya' },
        description: { type: 'string' },
      },
      required: ['entry_type', 'amount'],
    },
  },
  save_draft_style: {
    name: 'save_draft_style',
    description: 'Simpan catatan gaya penulisan untuk draft yang sedang dipelajari.',
    input_schema: { type: 'object', properties: { style_notes: { type: 'string' } }, required: ['style_notes'] },
  },
}

const STOP = new Set('yang dengan untuk dalam pada adalah dari atau akan saya kami bisa tolong mohon tentang kepada sebagai karena sudah belum harus dapat juga itu ini ada tidak oleh para bagi agar serta dalam antara'.split(' '))
function toQuery(text = '') {
  const words = [...new Set(text.toLowerCase().match(/[a-z0-9]{4,}/g) || [])].filter((w) => !STOP.has(w)).slice(0, 12)
  return words.join(' or ')
}


const rp = (n) => { const v = Math.round(Number(n) || 0); return (v < 0 ? '-' : '') + 'Rp' + new Intl.NumberFormat('id-ID').format(Math.abs(v)) }

async function findMatter(supabase, ref, ctx) {
  const key = (ref || '').trim()
  if (!key) return ctx.matterId ? (await supabase.from('matters').select('*').eq('id', ctx.matterId).single()).data : null
  if (/^[0-9a-f-]{36}$/i.test(key)) return (await supabase.from('matters').select('*').eq('id', key).single()).data
  const like = '%' + key.replace(/[%,]/g, ' ') + '%'
  const { data } = await supabase.from('matters').select('*')
    .or(`title.ilike.${like},client_name.ilike.${like},case_number.ilike.${like}`).order('created_at', { ascending: false }).limit(5)
  if (!data?.length) return null
  if (data.length > 1) return { ambiguous: data.map((m) => `${m.title} (${m.client_name || '-'}) id=${m.id}`) }
  return data[0]
}

async function fundSummary(supabase, matterId) {
  const { data } = await supabase.from('matter_funds').select('*').eq('matter_id', matterId).order('entry_date')
  let titipan = 0, pakai = 0
  const perKategori = {}
  for (const f of data || []) {
    const a = Number(f.amount)
    if (f.entry_type === 'titipan') titipan += a
    else { pakai += a; const c = f.category || 'lainnya'; perKategori[c] = (perKategori[c] || 0) + a }
  }
  return { rows: data || [], titipan, pakai, saldo: titipan - pakai, perKategori }
}

// ---------- eksekusi alat ----------
async function execTool(name, input, ctx) {
  const supabase = db()
  switch (name) {
    case 'search_knowledge': {
      const { data } = await supabase.rpc('search_knowledge', { q: toQuery(input.query) || input.query, n: 8 })
      return data?.length ? formatKnowledge(data) : 'Tidak ada hasil di memori.'
    }
    case 'search_drafts': {
      const { data } = await supabase.rpc('search_drafts', { q: toQuery(input.query) || input.query, n: 4 })
      return data?.length ? formatDrafts(data) : 'Tidak ada draft yang cocok.'
    }
    case 'save_knowledge': {
      const text = `${input.title}\n${input.content}`
      if (/\b\d{16}\b/.test(text) || /(no\.?|nomor)\s*rek(ening)?/i.test(text))
        return 'DITOLAK: berisi data pribadi/rekening. Hapus lalu simpan ulang tanpa data tersebut.'
      const url = input.source_url || null
      const personal = ['preferensi_atasan', 'gaya_tulisan', 'strategi'].includes(input.category)
      if (!url && !(personal && ctx.mode === 'chat'))
        return 'DITOLAK: sertakan source_url sumber yang benar-benar dibaca.'
      const tier = url ? tierFor(url) : 'user'
      const row = {
        category: input.category, title: input.title.slice(0, 200), content: input.content.slice(0, 8000),
        source_url: url, source_tier: tier, verified: !url, tags: input.tags || [],
        created_by: ctx.mode === 'learn' ? 'smith-mandiri' : 'smith',
      }
      const { data: ex } = await supabase.from('knowledge').select('id').eq('title', row.title).limit(1)
      if (ex?.length) await supabase.from('knowledge').update(row).eq('id', ex[0].id)
      else await supabase.from('knowledge').insert(row)
      ctx.saved.push({ title: row.title, url })
      return 'Tersimpan di memori.'
    }
    case 'make_document': {
      if (ctx.audience === 'client') return 'Tidak diizinkan.'
      const [{ data: firm }, { data: lawyers }] = await Promise.all([
        supabase.from('firm_profile').select('*').eq('id', 1).single(),
        supabase.from('lawyers').select('*').eq('active', true),
      ])
      const signers = []
      for (const s of input.signers || []) {
        const l = (lawyers || []).find((x) => x.full_name.toLowerCase().includes(s.name.toLowerCase()) || s.name.toLowerCase().includes(x.full_name.toLowerCase()))
        const entry = { full_name: l?.full_name || s.name, title: l?.title || '' }
        if (s.use_signature && l?.signature_allowed && l.signature_path) {
          const { data: file } = await supabase.storage.from('signatures').download(l.signature_path)
          if (file) {
            entry.image = Buffer.from(await file.arrayBuffer())
            const ext = l.signature_path.split('.').pop().toLowerCase()
            entry.imageType = ext === 'png' ? 'png' : 'jpg'
          }
        }
        signers.push(entry)
      }
      const buf = await buildDocx({ firm: firm || {}, body: input.body, font: input.font || 'Times New Roman', closing: input.closing, signers })
      const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'dokumen'
      const path = `${Date.now()}-${slug}.docx`
      const { error } = await supabase.storage.from('outputs').upload(path, buf, {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })
      if (error) throw new Error('Gagal menyimpan berkas: ' + error.message)
      ctx.files.push({ path, name: input.title + '.docx' })
      if (ctx.matterId) await supabase.from('matter_outputs').insert({ matter_id: ctx.matterId, kind: 'draft', title: input.title, content: input.body })
      if (input.save_to_library !== false)
        await supabase.from('drafts').insert({ doc_type: input.doc_type, title: input.title, content_text: input.body, origin: 'smith', matter_id: ctx.matterId || null, created_by: ctx.userId || null })
      const missing = signers.filter((s) => !s.image).length
      return `Dokumen dibuat: ${input.title}.docx.${missing ? ' Tanda tangan belum dipasang (ruang kosong untuk tanda tangan basah).' : ''}`
    }
    case 'save_matter_output': {
      if (!ctx.matterId) return 'Tidak ada kasus aktif.'
      await supabase.from('matter_outputs').insert({ matter_id: ctx.matterId, kind: input.kind, title: input.title, content: input.content })
      const col = { ringkasan: 'summary', analisis: 'analysis', strategi: 'strategy' }[input.kind]
      if (col) await supabase.from('matters').update({ [col]: input.content }).eq('id', ctx.matterId)
      return 'Tersimpan di kasus.'
    }
    case 'list_matters': {
      let q = supabase.from('matters').select('id,title,client_name,case_number,stage,status,created_at').order('created_at', { ascending: false }).limit(30)
      if (input.query) { const like = '%' + input.query.replace(/[%,]/g, ' ') + '%'; q = q.or(`title.ilike.${like},client_name.ilike.${like},case_number.ilike.${like}`) }
      const { data } = await q
      if (!data?.length) return 'Tidak ada perkara yang cocok.'
      const lines = []
      for (const m of data) {
        const f = await fundSummary(supabase, m.id)
        lines.push(`- ${m.title} | klien: ${m.client_name || '-'} | no: ${m.case_number || '-'} | tahap: ${m.stage || '-'} | status: ${m.status} | saldo dana: ${rp(f.saldo)} | id=${m.id}`)
      }
      return lines.join('\n')
    }
    case 'get_matter': {
      const m = await findMatter(supabase, input.matter, ctx)
      if (!m) return 'Perkara tidak ditemukan.'
      if (m.ambiguous) return 'Ada beberapa perkara yang cocok, tanyakan yang mana:\n' + m.ambiguous.join('\n')
      const [{ data: prog }, f, { data: files }, { data: outs }] = await Promise.all([
        supabase.from('matter_progress').select('*').eq('matter_id', m.id).order('event_date', { ascending: false }).limit(20),
        fundSummary(supabase, m.id),
        supabase.from('matter_files').select('file_name').eq('matter_id', m.id),
        supabase.from('matter_outputs').select('kind,title').eq('matter_id', m.id),
      ])
      return [
        `PERKARA: ${m.title} (id=${m.id})`,
        `Klien: ${m.client_name || '-'} | Lawan: ${m.opposing_party || '-'} | Bidang: ${m.practice_area || '-'}`,
        `No. perkara: ${m.case_number || '-'} | Pengadilan/instansi: ${m.court || '-'}`,
        `Tahap: ${m.stage || '-'} | Status: ${m.status || '-'} | Hasil: ${m.outcome || '-'}`,
        `Goal: ${m.goal || '-'}`,
        `Nilai perkara: ${m.case_value != null ? rp(m.case_value) : '-'} | Nilai kemenangan/perolehan: ${m.win_value != null ? rp(m.win_value) : '-'}`,
        `Agenda berikutnya: ${m.next_event_date || '-'} ${m.next_event_note || ''}`,
        `DANA OPERASIONAL (dihitung sistem): titipan ${rp(f.titipan)} | terpakai ${rp(f.pakai)} | saldo ${rp(f.saldo)}`,
        `Pemakaian per kategori: ${Object.entries(f.perKategori).map(([k, v]) => `${k} ${rp(v)}`).join('; ') || '-'}`,
        `Rincian dana:\n${f.rows.map((r) => `  ${r.entry_date} ${r.entry_type} ${rp(r.amount)} [${r.category || '-'}] ${r.description || ''}`).join('\n') || '  -'}`,
        `Riwayat progres:\n${(prog || []).map((p) => `  ${p.event_date} ${p.title}${p.stage ? ' (' + p.stage + ')' : ''}${p.note ? ': ' + p.note : ''}`).join('\n') || '  -'}`,
        `Berkas: ${(files || []).map((x) => x.file_name).join('; ') || '-'}`,
        `Hasil kerja: ${(outs || []).map((x) => `${x.kind}: ${x.title}`).join('; ') || '-'}`,
        m.summary ? `Ringkasan: ${m.summary.slice(0, 3000)}` : '',
      ].filter(Boolean).join('\n')
    }
    case 'update_matter': {
      const m = await findMatter(supabase, input.matter, ctx)
      if (!m || m.ambiguous) return m?.ambiguous ? 'Ada beberapa perkara cocok:\n' + m.ambiguous.join('\n') : 'Perkara tidak ditemukan.'
      const keys = ['case_number', 'court', 'opposing_party', 'stage', 'status', 'goal', 'outcome', 'case_value', 'win_value', 'next_event_date', 'next_event_note']
      const patch = {}
      for (const k of keys) if (input[k] !== undefined && input[k] !== '') patch[k] = input[k]
      if (!Object.keys(patch).length) return 'Tidak ada bidang yang diubah.'
      const { error } = await supabase.from('matters').update(patch).eq('id', m.id)
      if (error) return 'Gagal: ' + error.message
      return `Perkara "${m.title}" diperbarui: ${Object.keys(patch).join(', ')}.`
    }
    case 'add_progress': {
      const m = await findMatter(supabase, input.matter, ctx)
      if (!m || m.ambiguous) return m?.ambiguous ? 'Ada beberapa perkara cocok:\n' + m.ambiguous.join('\n') : 'Perkara tidak ditemukan.'
      const row = { matter_id: m.id, title: input.title, note: input.note || null, stage: input.stage || null, created_by: 'smith' }
      if (input.event_date) row.event_date = input.event_date
      const { error } = await supabase.from('matter_progress').insert(row)
      if (error) return 'Gagal: ' + error.message
      if (input.stage) await supabase.from('matters').update({ stage: input.stage }).eq('id', m.id)
      return `Progres dicatat pada "${m.title}": ${input.title}.`
    }
    case 'add_fund_entry': {
      const m = await findMatter(supabase, input.matter, ctx)
      if (!m || m.ambiguous) return m?.ambiguous ? 'Ada beberapa perkara cocok:\n' + m.ambiguous.join('\n') : 'Perkara tidak ditemukan.'
      if (!(Number(input.amount) > 0)) return 'Jumlah harus lebih dari nol.'
      // Smith tidak menulis langsung ke buku dana: hanya mengusulkan, staf menyetujui di tab Dana (decide_fund_proposal)
      const row = { matter_id: m.id, entry_type: input.entry_type, amount: Number(input.amount), category: input.category || null, description: input.description || null, proposed_by: 'smith' }
      if (input.entry_date) row.entry_date = input.entry_date
      let dup = supabase.from('fund_proposals').select('id').eq('status', 'menunggu').eq('matter_id', m.id).eq('entry_type', row.entry_type).eq('amount', row.amount)
      dup = row.description ? dup.eq('description', row.description) : dup.is('description', null)
      const { data: same } = await dup.limit(1)
      if (same?.length) return `Usulan yang sama sudah menunggu persetujuan staf di tab Dana pada "${m.title}". Saldo belum berubah.`
      const { error } = await supabase.from('fund_proposals').insert(row)
      if (error) return 'Gagal: ' + error.message
      const f = await fundSummary(supabase, m.id)
      return `Usulan ${input.entry_type} ${rp(input.amount)} pada "${m.title}" dicatat dan MENUNGGU persetujuan staf di tab Dana. Saldo belum berubah (saat ini titipan ${rp(f.titipan)}, terpakai ${rp(f.pakai)}, saldo ${rp(f.saldo)}). Beri tahu atasan agar menyetujuinya.`
    }
    case 'save_draft_style': {
      if (!ctx.draftId) return 'Tidak ada draft aktif.'
      await supabase.from('drafts').update({ style_notes: input.style_notes.slice(0, 4000) }).eq('id', ctx.draftId)
      return 'Catatan gaya tersimpan.'
    }
    default:
      return 'Alat tidak dikenal.'
  }
}

// ---------- prompt caching ----------
// Blok sistem utama sudah punya cache_control (lihat prompts.mjs). Di sini riwayat pesan ikut di-cache:
// setiap putaran memasang breakpoint di akhir pesan (tulis) dan di akhir pesan putaran sebelumnya (baca),
// sehingga cache tetap kena walau satu putaran menambah banyak blok (mis. puluhan hasil web_search,
// melewati batas lookback 20 blok). Total breakpoint: sistem + 2 = 3 dari maksimum 4.
// Salinan dibuat agar cache_control tidak menumpuk di array messages asli.
function markLastBlock(msg) {
  const blocks = typeof msg.content === 'string' ? [{ type: 'text', text: msg.content }] : [...msg.content]
  const i = blocks.length - 1
  if (i < 0 || (blocks[i].type === 'text' && !blocks[i].text?.trim())) return msg
  blocks[i] = { ...blocks[i], cache_control: { type: 'ephemeral' } }
  return { ...msg, content: blocks }
}
function withCacheBreakpoints(messages, prevEnd) {
  const marks = new Set([messages.length - 1])
  if (prevEnd >= 0 && prevEnd < messages.length - 1) marks.add(prevEnd)
  return messages.map((m, i) => (marks.has(i) ? markLastBlock(m) : m))
}

// ---------- loop agen ----------
async function runAgent({ system, messages, tools, ctx, maxTurns = 14 }) {
  const client = anthropic()
  if (!webSearchEnabled()) {
    tools = tools.filter((t) => !String(t.type || '').startsWith('web_search'))
    system = [...system, { type: 'text', text: 'CATATAN SISTEM: pencarian web sedang tidak tersedia. Jangan mengaku sudah memeriksa sumber daring; tandai setiap rujukan hukum yang belum dicek dari memori kantor dengan [PERLU DIVERIFIKASI].' }]
  }
  let finalText = ''
  let prevEnd = -1
  for (let turn = 0; turn < maxTurns; turn++) {
    const res = await client.messages.stream({ model: MODEL(), max_tokens: 16000, system, tools, messages: withCacheBreakpoints(messages, prevEnd) }).finalMessage()
    prevEnd = messages.length - 1
    const u = res.usage || {}
    console.log(`[cache] ${ctx.mode} putaran ${turn + 1}: baca=${u.cache_read_input_tokens || 0} tulis=${u.cache_creation_input_tokens || 0} input=${u.input_tokens || 0} output=${u.output_tokens || 0}`)
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
    if (text.trim()) finalText = text
    messages.push({ role: 'assistant', content: res.content })
    if (res.stop_reason === 'pause_turn') continue
    if (res.stop_reason === 'tool_use') {
      const results = []
      for (const b of res.content) {
        if (b.type !== 'tool_use') continue
        let out, isError = false
        try { out = await execTool(b.name, b.input, ctx) } catch (e) { out = 'Galat: ' + e.message; isError = true }
        results.push({ type: 'tool_result', tool_use_id: b.id, content: String(out).slice(0, 20000), is_error: isError })
      }
      messages.push({ role: 'user', content: results })
      continue
    }
    break
  }
  return finalText
}

function mergeHistory(rows) {
  const out = []
  for (const r of rows) {
    const last = out[out.length - 1]
    if (last && last.role === r.role) last.content += '\n\n' + r.content
    else out.push({ role: r.role, content: r.content })
  }
  while (out.length && out[0].role !== 'user') out.shift()
  return out
}

async function matterContext(matterId) {
  const supabase = db()
  const { data: m } = await supabase.from('matters').select('*').eq('id', matterId).single()
  if (!m) return ''
  const { data: files } = await supabase.from('matter_files').select('file_name').eq('matter_id', matterId)
  return [
    `KASUS AKTIF: ${m.title}`,
    m.client_name && `Klien: ${m.client_name}`,
    m.practice_area && `Bidang: ${m.practice_area}`,
    (m.case_number || m.court) && `No. perkara: ${m.case_number || '-'} | Pengadilan: ${m.court || '-'}`,
    (m.stage || m.goal) && `Tahap: ${m.stage || '-'} | Goal: ${m.goal || '-'}`,
    m.brief && `Arahan atasan: ${m.brief}`,
    m.summary && `Ringkasan:\n${m.summary.slice(0, 4000)}`,
    m.analysis && `Analisis:\n${m.analysis.slice(0, 6000)}`,
    m.strategy && `Strategi:\n${m.strategy.slice(0, 5000)}`,
    files?.length && `Berkas: ${files.map((f) => f.file_name).join('; ')}`,
  ].filter(Boolean).join('\n')
}

async function matterFileBlocks(matterId) {
  const supabase = db()
  const { data: files } = await supabase.from('matter_files').select('*').eq('matter_id', matterId).order('created_at')
  const blocks = []
  for (const f of files || []) {
    const { data: blob, error } = await supabase.storage.from('matter-files').download(f.storage_path)
    if (error || !blob) { blocks.push({ type: 'text', text: `[Berkas ${f.file_name} gagal dibaca]` }); continue }
    const buf = Buffer.from(await blob.arrayBuffer())
    const name = f.file_name.toLowerCase()
    blocks.push({ type: 'text', text: `=== BERKAS: ${f.file_name} ===` })
    if (buf.length > 24 * 1024 * 1024) blocks.push({ type: 'text', text: '[Berkas terlalu besar, dilewati]' })
    else if (name.endsWith('.pdf')) blocks.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') } })
    else if (name.endsWith('.docx')) blocks.push({ type: 'text', text: (await mammoth.extractRawText({ buffer: buf })).value.slice(0, 150000) })
    else if (/\.(png|jpe?g|webp|gif)$/.test(name)) {
      const mt = name.endsWith('png') ? 'image/png' : name.endsWith('webp') ? 'image/webp' : name.endsWith('gif') ? 'image/gif' : 'image/jpeg'
      blocks.push({ type: 'image', source: { type: 'base64', media_type: mt, data: buf.toString('base64') } })
    } else if (/\.(txt|md|csv)$/.test(name)) blocks.push({ type: 'text', text: buf.toString('utf8').slice(0, 150000) })
    else blocks.push({ type: 'text', text: '[Format tidak didukung untuk dibaca langsung]' })
  }
  return blocks
}

// ---------- pekerjaan ----------
const CLIENT_DAILY_LIMIT = () => Number(process.env.SMITH_CLIENT_DAILY_LIMIT) || 20
async function repliesInLast24h(supabase, userId) {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const { count, error } = await supabase.from('messages')
    .select('id, conversations!inner(user_id)', { count: 'exact', head: true })
    .eq('role', 'assistant').eq('conversations.user_id', userId).gte('created_at', since)
  if (error) console.error('batas harian: gagal menghitung', error.message)
  return count || 0
}

async function chatJob(auth, body) {
  const supabase = db()
  const { data: conv } = await supabase.from('conversations').select('*').eq('id', body.conversation_id).single()
  if (!conv || conv.user_id !== auth.user.id) return
  const client = auth.profile?.role === 'client'
  const audience = client ? 'client' : conv.audience
  const matterId = !client && (body.matter_id || conv.matter_id) ? body.matter_id || conv.matter_id : null
  if (body.job === 'analyze_matter' && (!isStaff(auth.profile) || !matterId)) return

  // Pagar biaya: pendaftaran terbuka membuat akun baru berperan 'client', dan setiap putaran memakai model + pencarian web.
  // 1) Hanya pesan pengguna yang belum dijawab yang boleh diproses (panggilan ulang tidak menggandakan biaya).
  // 2) Klien dibatasi jumlah jawaban per 24 jam (SMITH_CLIENT_DAILY_LIMIT, default 20); staf tidak dibatasi.
  const stop = (note) => supabase.from('conversations').update({ status: note ? 'error' : 'idle', status_note: note || null }).eq('id', conv.id)
  const { data: lastMsg } = await supabase.from('messages').select('role').eq('conversation_id', conv.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (lastMsg?.role !== 'user') { await stop(); return }
  if (client) {
    const used = await repliesInLast24h(supabase, auth.user.id)
    if (used >= CLIENT_DAILY_LIMIT()) { await stop('Batas penggunaan harian tercapai. Silakan hubungi kantor kami secara langsung.'); return }
  }

  await supabase.from('conversations').update({ status: 'working', status_note: body.job === 'analyze_matter' ? 'Mempelajari berkas kasus…' : 'Smith sedang mengerjakan…' }).eq('id', conv.id)
  try {
    const { data: rows } = await supabase.from('messages').select('role,content').eq('conversation_id', conv.id).order('created_at').limit(60)
    const messages = mergeHistory(rows || [])
    const lastUser = [...(rows || [])].reverse().find((r) => r.role === 'user')?.content || ''

    const [{ data: firm }, { data: lawyers }] = await Promise.all([
      supabase.from('firm_profile').select('*').eq('id', 1).single(),
      supabase.from('lawyers').select('*'),
    ])
    let knowledgeBlock = '', draftsBlock = '', matterBlock = ''
    if (audience !== 'client') {
      const q = toQuery(lastUser)
      if (q) {
        const [k, d] = await Promise.all([supabase.rpc('search_knowledge', { q, n: 8 }), supabase.rpc('search_drafts', { q, n: 3 })])
        knowledgeBlock = formatKnowledge(k.data)
        draftsBlock = formatDrafts(d.data)
      }
      if (matterId) matterBlock = await matterContext(matterId)
    }
    const system = buildSystem({ firm, lawyers: lawyers || [], audience, knowledgeBlock, draftsBlock, matterBlock, lang: body.lang === 'en' ? 'en' : 'id' })

    if (body.job === 'analyze_matter') {
      const blocks = await matterFileBlocks(matterId)
      const last = messages[messages.length - 1]
      last.content = [...blocks, { type: 'text', text: last.content }]
    }

    const tools = audience === 'client'
      ? [WEB]
      : [WEB, TOOLS.search_knowledge, TOOLS.save_knowledge, TOOLS.search_drafts, TOOLS.make_document, TOOLS.list_matters, TOOLS.get_matter, TOOLS.update_matter, TOOLS.add_progress, TOOLS.add_fund_entry, ...(matterId ? [TOOLS.save_matter_output] : [])]
    const ctx = { mode: 'chat', audience, matterId, userId: auth.user.id, saved: [], files: [] }
    let text = await runAgent({ system, messages, tools, ctx, maxTurns: body.job === 'analyze_matter' ? 24 : 14 })
    if (!text.trim()) text = body.lang === 'en' ? 'Sorry, I could not put together an answer. Please resend the question.' : 'Maaf, saya belum berhasil menyusun jawaban. Coba kirim ulang pertanyaannya.'
    for (const f of ctx.files) text += `\n\n[[file:${f.path}|${f.name}]]`
    await supabase.from('messages').insert({ conversation_id: conv.id, role: 'assistant', content: text })
    const patch = { status: 'idle', status_note: null, updated_at: new Date().toISOString() }
    if (conv.title === 'Percakapan baru' && lastUser) patch.title = lastUser.slice(0, 60)
    await supabase.from('conversations').update(patch).eq('id', conv.id)
  } catch (e) {
    console.error(e)
    await supabase.from('conversations').update({ status: 'error', status_note: String(e.message || e).slice(0, 300) }).eq('id', conv.id)
  }
}

async function learnJob(body) {
  const supabase = db()
  try {
    const [{ data: firm }, { data: lawyers }] = await Promise.all([
      supabase.from('firm_profile').select('*').eq('id', 1).single(),
      supabase.from('lawyers').select('*'),
    ])
    const system = buildSystem({ firm, lawyers: lawyers || [], audience: 'internal' })
    const prompt = `Waktunya belajar mandiri. Topik: ${body.topic}.

Tugasmu:
1. Cek dulu search_knowledge agar tidak mengulang yang sudah ada.
2. Dengan web_search, cari perkembangan terbaru dan hal penting yang perlu dikuasai (perubahan peraturan, putusan MK/MA, SEMA/PERMA, yurisprudensi, praktik). Utamakan sumber resmi (peraturan.go.id, JDIH, mahkamahagung.go.id, putusan3.mahkamahagung.go.id, mkri.id), tetapi jurnal, doktrin, putusan pengadilan lain, dan pemberitaan juga boleh dipelajari; tandai tingkat sumbernya. Tidak ada topik yang dilarang bila dibutuhkan perkara.
3. Simpan 3 sampai 6 butir paling berguna lewat save_knowledge, masing-masing dengan source_url, ringkasan akurat (nomor, tahun, pasal persis seperti sumber), dan tag. Jangan simpan dugaan.
4. Akhiri dengan ringkasan singkat apa yang dipelajari dan apa yang masih perlu diverifikasi.`
    const ctx = { mode: 'learn', audience: 'internal', saved: [], files: [] }
    const summary = await runAgent({ system, messages: [{ role: 'user', content: prompt }], tools: [WEB, TOOLS.search_knowledge, TOOLS.save_knowledge], ctx, maxTurns: 16 })
    await supabase.from('learning_log').insert({ topic: body.topic, summary: summary.slice(0, 6000), sources: ctx.saved })
    if (body.job_id) await supabase.from('jobs').update({ status: 'done' }).eq('id', body.job_id)
  } catch (e) {
    console.error(e)
    if (body.job_id) await supabase.from('jobs').update({ status: 'error', error: String(e.message || e).slice(0, 500) }).eq('id', body.job_id)
  }
}

async function learnDraftJob(body) {
  const supabase = db()
  const { data: d } = await supabase.from('drafts').select('*').eq('id', body.draft_id).single()
  if (!d) return
  try {
    const system = buildSystem({ firm: null, lawyers: [], audience: 'internal' })
    const prompt = `Pelajari draft kantor berikut (${d.doc_type}: ${d.title}). Tulis catatan gaya yang bisa dipakai meniru draft serupa: susunan bagian, kalimat pembuka dan penutup, penomoran, istilah dan rumusan khas, nada, format tanggal dan alamat, hal yang selalu dicantumkan. Jangan memasukkan data pribadi klien. Simpan lewat save_draft_style (maks 2500 karakter).\n\n${d.content_text.slice(0, 60000)}`
    await runAgent({ system, messages: [{ role: 'user', content: prompt }], tools: [TOOLS.save_draft_style], ctx: { mode: 'draft', draftId: d.id, saved: [], files: [] }, maxTurns: 3 })
  } catch (e) { console.error(e) }
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  const body = await readJsonObject(req)
  if (!body) return json({ error: 'bad request' }, 400)
  if (isInternal(req) && body.job === 'learn') { await learnJob(body); return json({ ok: true }) }

  const auth = await authenticate(req)
  if (!auth) return json({ error: 'unauthorized' }, 401)

  if (body.job === 'chat' || body.job === 'analyze_matter') await chatJob(auth, body)
  else if (body.job === 'learn' && auth.profile?.role === 'owner') await learnJob(body)
  else if (body.job === 'learn_draft' && isStaff(auth.profile)) await learnDraftJob(body)
  return json({ ok: true })
}

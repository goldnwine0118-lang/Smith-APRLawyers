import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

// Laporan perkara (dana & progres) dalam PDF A4. Font standar PDF (WinAnsi),
// jadi teks dibersihkan dari karakter yang tidak bisa dikodekan.

const W = 595.28, H = 841.89, M = 48
const INK = rgb(0.07, 0.07, 0.08), MUTED = rgb(0.42, 0.41, 0.39), RULE = rgb(0.85, 0.83, 0.8)
const GOLD = rgb(0.72, 0.58, 0.25), TILE = rgb(0.05, 0.05, 0.05), SILVER = rgb(0.85, 0.84, 0.83)
const IN = rgb(0.18, 0.36, 0.23), OUT = rgb(0.61, 0.17, 0.17)

const L = {
  id: {
    dana: 'Laporan Pengeluaran Dana Perkara', progres: 'Laporan Progres & Pembaruan Perkara',
    client: 'Klien', opp: 'Pihak lawan', no: 'No. perkara', court: 'Pengadilan / instansi', area: 'Bidang', status: 'Status',
    stage: 'Tahap saat ini', goal: 'Goal perkara', value: 'Nilai perkara', win: 'Nilai kemenangan / perolehan',
    next: 'Agenda berikutnya', outcome: 'Hasil akhir', period: 'Periode data', printed: 'Dicetak',
    deposits: 'Titipan klien', spent: 'Terpakai', balance: 'Saldo', perCat: 'Pemakaian per kategori',
    date: 'Tanggal', desc: 'Uraian', inn: 'Masuk', out: 'Keluar', running: 'Saldo',
    timeline: 'Kronologi progres', summary: 'Ringkasan perkara', none: 'Belum ada catatan.',
    conf: 'RAHASIA', by: 'Diunduh oleh', appr: 'Disetujui oleh', ref: 'Ref', page: 'Hal.',
  },
  en: {
    dana: 'Case Expense Report', progres: 'Case Progress & Update Report',
    client: 'Client', opp: 'Opposing party', no: 'Case no.', court: 'Court / agency', area: 'Practice area', status: 'Status',
    stage: 'Current stage', goal: 'Case goal', value: 'Case value', win: 'Amount won / recovered',
    next: 'Next agenda', outcome: 'Final outcome', period: 'Data period', printed: 'Printed',
    deposits: 'Client deposits', spent: 'Spent', balance: 'Balance', perCat: 'Spending by category',
    date: 'Date', desc: 'Description', inn: 'In', out: 'Out', running: 'Balance',
    timeline: 'Progress chronology', summary: 'Case summary', none: 'No entries yet.',
    conf: 'CONFIDENTIAL', by: 'Downloaded by', appr: 'Approved by', ref: 'Ref', page: 'Page',
  },
}

const MAP = { '−': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-', ' ': ' ', '→': '->', '←': '<-' }
const clean = (s) => String(s ?? '').replace(/[−–—‘’“”…• →←]/g, (c) => MAP[c])
  .replace(/\r/g, '').replace(/\t/g, ' ').replace(/[^\n\x20-\x7e\xa1-\xff]/gu, '').replace(/ {2,}/g, ' ')

export const rp = (n) => { const v = Math.round(Number(n) || 0); return (v < 0 ? '-' : '') + 'Rp' + new Intl.NumberFormat('id-ID').format(Math.abs(v)) }
const fdate = (d, lang) => d ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d)) : '-'
const fstamp = (d, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }).format(d) + ' WIB'

class Writer {
  async init(lang) {
    this.lang = lang
    this.doc = await PDFDocument.create()
    this.f = await this.doc.embedFont(StandardFonts.Helvetica)
    this.b = await this.doc.embedFont(StandardFonts.HelveticaBold)
    this.serif = await this.doc.embedFont(StandardFonts.TimesRoman)
    this.page = null
    this.newPage()
    return this
  }
  newPage() { this.page = this.doc.addPage([W, H]); this.y = H - M }
  ensure(h) { if (this.y - h < M + 34) { this.newPage(); this.y -= 6 } }
  text(s, x, y, { size = 10, font = this.f, color = INK } = {}) { this.page.drawText(clean(s), { x, y, size, font, color }) }
  width(s, size, font = this.f) { return font.widthOfTextAtSize(clean(s), size) }
  wrap(s, maxW, size, font = this.f) {
    const out = []
    for (const para of clean(s).split('\n')) {
      let line = ''
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const next = line ? line + ' ' + word : word
        if (font.widthOfTextAtSize(next, size) <= maxW) { line = next; continue }
        if (line) out.push(line)
        // kata sangat panjang dipotong paksa
        let w = word
        while (font.widthOfTextAtSize(w, size) > maxW) {
          let i = w.length
          while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--
          out.push(w.slice(0, i)); w = w.slice(i)
        }
        line = w
      }
      out.push(line)
    }
    return out
  }
  rule(color = RULE, t = 0.6) { this.page.drawLine({ start: { x: M, y: this.y }, end: { x: W - M, y: this.y }, thickness: t, color }) }
}

// Logo APR: tiga ubin membulat A-P-R (versi hitam-perak)
function drawLogo(w, x, y, s = 0.3) {
  const tile = 95 * s, gap = 96 * s, r = 20 * s, h = 91 * s
  ;[['A', TILE, SILVER], ['P', SILVER, TILE], ['R', TILE, SILVER]].forEach(([ch, bg, fg], i) => {
    const tx = x + i * gap
    const path = `M ${r} 0 H ${tile - r} Q ${tile} 0 ${tile} ${r} V ${h - r} Q ${tile} ${h} ${tile - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`
    w.page.drawSvgPath(path, { x: tx, y: y + h, color: bg, borderColor: GOLD, borderWidth: 0.8 })
    const size = 68 * s
    w.page.drawText(ch, { x: tx + (tile - w.serif.widthOfTextAtSize(ch, size)) / 2, y: y + 23 * s, size, font: w.serif, color: fg })
  })
  return { width: gap * 2 + tile, height: h }
}

function header(w, firm, title, m) {
  const t = L[w.lang]
  const logo = drawLogo(w, M, w.y - 28, 0.3)
  w.text(firm?.name || 'APR Lawyers', M + logo.width + 12, w.y - 12, { size: 13, font: w.serif })
  w.text('COUNSELLORS AT LAW', M + logo.width + 12, w.y - 25, { size: 7, color: GOLD })
  const addr = (firm?.addresses || []).map((a) => a.text).filter(Boolean)[0]
  const contact = [firm?.email, ...(firm?.phones || []).slice(0, 1)].filter(Boolean).join('  |  ')
  const rx = W - M
  if (addr) { const l = w.wrap(addr.replace(/\n/g, ', '), 210, 7)[0]; w.text(l, rx - w.width(l, 7), w.y - 12, { size: 7, color: MUTED }) }
  if (contact) w.text(contact, rx - w.width(contact, 7), w.y - 22, { size: 7, color: MUTED })
  w.y -= 42
  w.page.drawLine({ start: { x: M, y: w.y }, end: { x: W - M, y: w.y }, thickness: 1, color: GOLD })
  w.y -= 26
  w.text(title, M, w.y, { size: 17, font: w.serif })
  w.y -= 18
  for (const l of w.wrap(m.title, W - 2 * M, 11, w.b)) { w.text(l, M, w.y, { size: 11, font: w.b }); w.y -= 14 }
  const meta = [m.client_name && `${t.client}: ${m.client_name}`, m.case_number && `${t.no}: ${m.case_number}`, m.court].filter(Boolean).join('   |   ')
  if (meta) for (const l of w.wrap(meta, W - 2 * M, 8.5)) { w.text(l, M, w.y, { size: 8.5, color: MUTED }); w.y -= 11 }
  w.y -= 8
}

function footer(w, stamp) {
  const t = L[w.lang]
  const pages = w.doc.getPages()
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: M + 14 }, end: { x: W - M, y: M + 14 }, thickness: 0.5, color: RULE })
    const left = clean(`${t.conf}  |  ${t.by} ${stamp.by} - ${stamp.at}  |  ${t.appr} ${stamp.approver}  |  ${t.ref} ${stamp.ref}`)
    const size = 6.5
    let l = left
    while (w.f.widthOfTextAtSize(l, size) > W - 2 * M - 50 && l.length > 10) l = l.slice(0, -2)
    p.drawText(l, { x: M, y: M + 4, size, font: w.f, color: MUTED })
    const pg = `${t.page} ${i + 1}/${pages.length}`
    p.drawText(pg, { x: W - M - w.f.widthOfTextAtSize(pg, size), y: M + 4, size, font: w.f, color: MUTED })
  })
}

function sectionTitle(w, s) {
  w.ensure(40)
  w.text(s.toUpperCase(), M, w.y, { size: 8, font: w.b, color: GOLD }); w.y -= 6
  w.rule(); w.y -= 14
}

export async function expenseReport({ firm, matter, funds, lang = 'id', stamp }) {
  const w = await new Writer().init(lang), t = L[lang]
  header(w, firm, t.dana, matter)
  const rows = [...funds].sort((a, b) => String(a.entry_date).localeCompare(String(b.entry_date)) || String(a.created_at).localeCompare(String(b.created_at)))
  const dep = rows.filter((r) => r.entry_type === 'titipan').reduce((a, r) => a + Number(r.amount), 0)
  const used = rows.filter((r) => r.entry_type === 'pemakaian').reduce((a, r) => a + Number(r.amount), 0)

  // kotak ringkasan
  const bw = (W - 2 * M) / 3
  ;[[t.deposits, dep, IN], [t.spent, used, OUT], [t.balance, dep - used, dep - used < 0 ? OUT : INK]].forEach(([k, v, c], i) => {
    const x = M + i * bw
    w.page.drawRectangle({ x, y: w.y - 40, width: bw - (i < 2 ? 6 : 0), height: 44, borderColor: RULE, borderWidth: 0.6 })
    w.text(k, x + 9, w.y - 8, { size: 7.5, color: MUTED })
    w.text(rp(v), x + 9, w.y - 28, { size: 13, font: w.serif, color: c })
  })
  w.y -= 58
  if (rows.length) { w.text(`${t.period}: ${fdate(rows[0].entry_date, lang)} - ${fdate(rows[rows.length - 1].entry_date, lang)}`, M, w.y, { size: 8, color: MUTED }); w.y -= 18 }

  // tabel
  sectionTitle(w, lang === 'en' ? 'Ledger' : 'Rincian buku dana')
  const cols = [{ k: t.date, w: 62 }, { k: t.desc, w: 197 }, { k: t.inn, w: 78, r: 1 }, { k: t.out, w: 78, r: 1 }, { k: t.running, w: W - 2 * M - 62 - 197 - 156, r: 1 }]
  const head = () => {
    let x = M
    w.page.drawRectangle({ x: M, y: w.y - 5, width: W - 2 * M, height: 17, color: rgb(0.95, 0.94, 0.92) })
    cols.forEach((c) => { const tx = c.r ? x + c.w - 4 - w.width(c.k, 7.5, w.b) : x + 4; w.text(c.k, tx, w.y, { size: 7.5, font: w.b }); x += c.w })
    w.y -= 18
  }
  head()
  let bal = 0
  if (!rows.length) { w.text(t.none, M + 4, w.y, { size: 9, color: MUTED }); w.y -= 14 }
  for (const r of rows) {
    const amt = Number(r.amount), isIn = r.entry_type === 'titipan'
    bal += isIn ? amt : -amt
    const catLines = w.wrap(r.category || '-', cols[1].w - 8, 8.5, w.b)
    const descLines = r.description ? w.wrap(r.description, cols[1].w - 8, 7.5) : []
    const h = catLines.length * 11 + descLines.length * 9.5 + 7
    if (w.y - h < M + 34) { w.newPage(); w.y -= 6; head() }
    let x = M
    w.text(fdate(r.entry_date, lang), x + 4, w.y, { size: 8.5 }); x += cols[0].w
    let yy = w.y
    for (const l of catLines) { w.text(l, x + 4, yy, { size: 8.5, font: w.b }); yy -= 11 }
    for (const l of descLines) { w.text(l, x + 4, yy + 1, { size: 7.5, color: MUTED }); yy -= 9.5 }
    x += cols[1].w
    const num = (v, cw, color) => { if (v != null) w.text(v, x + cw - 4 - w.width(v, 8.5), w.y, { size: 8.5, color }); x += cw }
    num(isIn ? rp(amt) : null, cols[2].w, IN)
    num(isIn ? null : rp(amt), cols[3].w, OUT)
    num(rp(bal), cols[4].w, bal < 0 ? OUT : INK)
    w.y -= h
    w.page.drawLine({ start: { x: M, y: w.y + 8 }, end: { x: W - M, y: w.y + 8 }, thickness: 0.4, color: RULE })
  }

  // per kategori
  const per = {}
  rows.filter((r) => r.entry_type === 'pemakaian').forEach((r) => { const c = r.category || '-'; per[c] = (per[c] || 0) + Number(r.amount) })
  const cats = Object.entries(per).sort((a, b) => b[1] - a[1])
  if (cats.length) {
    w.y -= 10
    sectionTitle(w, t.perCat)
    for (const [c, v] of cats) {
      w.ensure(14)
      const pct = used ? ` (${Math.round((v / used) * 100)}%)` : ''
      w.text(c, M + 4, w.y, { size: 9 })
      const s = rp(v) + pct
      w.text(s, W - M - 4 - w.width(s, 9), w.y, { size: 9 })
      w.y -= 13
    }
  }
  footer(w, stamp)
  return w.doc.save()
}

export async function progressReport({ firm, matter, progress, lang = 'id', stamp }) {
  const w = await new Writer().init(lang), t = L[lang]
  header(w, firm, t.progres, matter)
  sectionTitle(w, t.summary)
  const kv = [
    [t.client, matter.client_name], [t.opp, matter.opposing_party], [t.no, matter.case_number], [t.court, matter.court],
    [t.area, matter.practice_area], [t.status, matter.status], [t.stage, matter.stage], [t.goal, matter.goal],
    [t.value, matter.case_value != null ? rp(matter.case_value) : null], [t.win, matter.win_value != null ? rp(matter.win_value) : null],
    [t.next, matter.next_event_date ? fdate(matter.next_event_date, lang) + (matter.next_event_note ? ' - ' + matter.next_event_note : '') : null],
    [t.outcome, matter.outcome],
  ].filter(([, v]) => v != null && String(v).trim() !== '')
  for (const [k, v] of kv) {
    const lines = w.wrap(v, W - 2 * M - 150, 9)
    w.ensure(lines.length * 12 + 4)
    w.text(k, M + 4, w.y, { size: 8.5, color: MUTED })
    lines.forEach((l, i) => w.text(l, M + 150, w.y - i * 12, { size: 9 }))
    w.y -= lines.length * 12 + 4
  }
  w.y -= 10
  sectionTitle(w, t.timeline)
  const rows = [...progress].sort((a, b) => String(b.event_date).localeCompare(String(a.event_date)) || String(b.created_at).localeCompare(String(a.created_at)))
  if (!rows.length) { w.text(t.none, M + 4, w.y, { size: 9, color: MUTED }); w.y -= 14 }
  for (const r of rows) {
    const title = w.wrap(r.title, W - 2 * M - 110, 9.5, w.b)
    const note = r.note ? w.wrap(r.note, W - 2 * M - 110, 8.5) : []
    const h = title.length * 12 + note.length * 11 + (r.stage ? 11 : 0) + 10
    w.ensure(h)
    w.page.drawCircle({ x: M + 6, y: w.y + 3, size: 2.6, color: GOLD })
    w.text(fdate(r.event_date, lang), M + 16, w.y, { size: 8.5, color: MUTED })
    let yy = w.y
    title.forEach((l) => { w.text(l, M + 110, yy, { size: 9.5, font: w.b }); yy -= 12 })
    if (r.stage) { w.text(r.stage, M + 110, yy, { size: 8, color: GOLD }); yy -= 11 }
    note.forEach((l) => { w.text(l, M + 110, yy, { size: 8.5, color: INK }); yy -= 11 })
    w.y -= h
  }
  footer(w, stamp)
  return w.doc.save()
}

export const stampTime = (lang) => fstamp(new Date(), lang)

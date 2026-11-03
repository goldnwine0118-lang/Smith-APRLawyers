import {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, Header, Footer,
  AlignmentType, WidthType, BorderStyle, ShadingType, VerticalAlign, PageNumber, PageBreak,
} from 'docx'
import fs from 'node:fs'

const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE }

// ---------- inline: **tebal**, *miring* ----------
function runs(text, base = {}) {
  const out = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g
  let last = 0
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }))
    const tok = m[0]
    if (tok.startsWith('**')) out.push(new TextRun({ text: tok.slice(2, -2), bold: true, ...base }))
    else out.push(new TextRun({ text: tok.slice(1, -1), italics: true, ...base }))
    last = m.index + tok.length
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }))
  return out.length ? out : [new TextRun({ text: '', ...base })]
}

// ---------- isi dokumen (markdown ringan) ----------
function bodyBlocks(body, font, size) {
  const base = { font, size }
  const blocks = []
  const lines = body.replace(/\r/g, '').split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (/^\s*\|/.test(line)) {
      const rows = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        if (!/^\s*\|[\s:-]+\|/.test(lines[i]) || /[A-Za-z0-9]/.test(lines[i])) {
          rows.push(lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
        }
        i++
      }
      const cols = Math.max(...rows.map((r) => r.length))
      blocks.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: rows.map((r, ri) =>
            new TableRow({
              children: Array.from({ length: cols }, (_, ci) =>
                new TableCell({
                  verticalAlign: VerticalAlign.TOP,
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  shading: ri === 0 ? { type: ShadingType.CLEAR, fill: 'E7E5E5' } : undefined,
                  children: [new Paragraph({ children: runs(r[ci] || '', { ...base, bold: ri === 0 }) })],
                })
              ),
            })
          ),
        }),
        new Paragraph({ children: [] })
      )
      continue
    }
    i++
    const t = line.trim()
    if (!t) { blocks.push(new Paragraph({ children: [], spacing: { after: 60 } })); continue }
    if (t === '\\pagebreak') { blocks.push(new Paragraph({ children: [new PageBreak()] })); continue }
    if (t.startsWith('# '))
      blocks.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 160 }, children: runs(t.slice(2), { ...base, bold: true, size: size + 4 }) }))
    else if (t.startsWith('## '))
      blocks.push(new Paragraph({ spacing: { before: 200, after: 100 }, keepNext: true, children: runs(t.slice(3), { ...base, bold: true }) }))
    else if (t.startsWith('^^ '))
      blocks.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: runs(t.slice(3), base) }))
    else if (t.startsWith('>> '))
      blocks.push(new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 80 }, children: runs(t.slice(3), base) }))
    else if (/^\d+\.\s/.test(t)) {
      const [, num, rest] = t.match(/^(\d+\.)\s+(.*)$/)
      blocks.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 }, indent: { left: 567, hanging: 567 }, children: [new TextRun({ text: num + '\t', ...base }), ...runs(rest, base)], tabStops: [{ type: 'left', position: 567 }] }))
    } else if (/^[a-z]\.\s/.test(t)) {
      const [, num, rest] = t.match(/^([a-z]\.)\s+(.*)$/)
      blocks.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 100 }, indent: { left: 1134, hanging: 567 }, children: [new TextRun({ text: num + '\t', ...base }), ...runs(rest, base)], tabStops: [{ type: 'left', position: 1134 }] }))
    } else if (/^[-•]\s/.test(t)) {
      blocks.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 80 }, indent: { left: 1134, hanging: 340 }, children: [new TextRun({ text: '•\t', ...base }), ...runs(t.replace(/^[-•]\s+/, ''), base)], tabStops: [{ type: 'left', position: 1134 }] }))
    } else
      blocks.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 }, children: runs(t, base) }))
  }
  return blocks
}

// ---------- kop surat ----------
function firstHeader(font) {
  const bar = () =>
    new TableCell({
      borders: NO_BORDERS, verticalAlign: VerticalAlign.CENTER, width: { size: 2150, type: WidthType.DXA },
      children: [new Paragraph({ shading: { type: ShadingType.CLEAR, fill: '000000' }, spacing: { line: 160, lineRule: 'exact' }, children: [new TextRun({ text: ' ', size: 10 })] })],
    })
  const mid = new TableCell({
    borders: NO_BORDERS, verticalAlign: VerticalAlign.CENTER, width: { size: 5006, type: WidthType.DXA },
    children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'APR LAWYERS', font: 'Garamond', size: 40, characterSpacing: 30 })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Counsellors At Law', font: 'Garamond', size: 22, characterSpacing: 40 })] }),
    ],
  })
  return new Header({
    children: [
      new Table({ width: { size: 9306, type: WidthType.DXA }, columnWidths: [2150, 5006, 2150], borders: { ...NO_BORDERS, insideHorizontal: NONE, insideVertical: NONE }, rows: [new TableRow({ children: [bar(), mid, bar()] })] }),
      new Paragraph({ children: [] }),
    ],
  })
}
function nextHeader(logo) {
  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: logo ? [new ImageRun({ type: 'jpg', data: logo, transformation: { width: 84, height: 46 } })] : [new TextRun({ text: 'APR LAWYERS', font: 'Garamond', size: 22, bold: true })],
      }),
    ],
  })
}
function footer(firm) {
  const small = { font: 'Garamond', size: 16 }
  const addrs = (firm.addresses || []).slice(0, 2)
  const cell = (lines, left) =>
    new TableCell({
      verticalAlign: VerticalAlign.TOP, width: { size: 33, type: WidthType.PERCENTAGE },
      borders: { top: NONE, bottom: NONE, right: NONE, left: left ? { style: BorderStyle.SINGLE, size: 6, color: '000000' } : NONE },
      margins: { left: left ? 160 : 0, right: 80 },
      children: lines.map((l) => new Paragraph({ children: [new TextRun({ text: l, ...small })] })),
    })
  const cols = addrs.map((a) => [a.label.replace('Kantor ', '') + ' Office :', ...a.text.split(/,\s*/).reduce((acc, p) => {
    const last = acc[acc.length - 1]
    if (last && (last + ', ' + p).length < 34) acc[acc.length - 1] = last + ', ' + p
    else acc.push(p)
    return acc
  }, [])])
  const contact = [...(firm.phones || []).map((p) => 'Phone : ' + p), firm.email, firm.website].filter(Boolean)
  return new Footer({
    children: [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { ...NO_BORDERS, insideHorizontal: NONE, insideVertical: NONE },
        rows: [new TableRow({ children: [...cols.map((c, idx) => cell(c, idx > 0)), cell(contact, true)] })],
      }),
      new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], font: 'Garamond', size: 16 })] }),
    ],
  })
}

// ---------- tanda tangan ----------
function signatureBlock(signers) {
  if (!signers?.length) return []
  const cell = (s) =>
    new TableCell({
      borders: NO_BORDERS, width: { size: 50, type: WidthType.PERCENTAGE },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: s.image ? [new ImageRun({ type: s.imageType || 'jpg', data: s.image, transformation: { width: 120, height: 60 } })] : [new TextRun({ text: ' ' }), new TextRun({ break: 3 })],
        }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${s.full_name}${s.title ? ', ' + s.title : ''}`, bold: true, size: 22 })] }),
      ],
    })
  const rows = []
  for (let i = 0; i < signers.length; i += 2)
    rows.push(new TableRow({ cantSplit: true, children: [cell(signers[i]), signers[i + 1] ? cell(signers[i + 1]) : new TableCell({ borders: NO_BORDERS, children: [new Paragraph({ children: [] })] })] }))
  return [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { ...NO_BORDERS, insideHorizontal: NONE, insideVertical: NONE }, rows })]
}

async function loadLogo() {
  const base = process.env.URL || process.env.DEPLOY_URL
  try {
    if (base) {
      const r = await fetch(base.replace(/\/$/, '') + '/logo-apr.jpg')
      if (r.ok) return Buffer.from(await r.arrayBuffer())
    }
  } catch {}
  for (const p of ['public/logo-apr.jpg', '../../public/logo-apr.jpg', 'dist/logo-apr.jpg']) {
    try { return fs.readFileSync(p) } catch {}
  }
  return null
}

/**
 * Membuat .docx berkop APR.
 * @param {object} o { firm, body, font?, size?, closing?:{lines:[]}, signers?:[{full_name,title,image?}] }
 */
export async function buildDocx({ firm, body, font = 'Times New Roman', size = 24, closing, signers }) {
  const logo = await loadLogo()
  const children = [
    ...bodyBlocks(body, font, size),
    ...(closing?.length ? [new Paragraph({ children: [], spacing: { before: 240 } }), ...closing.map((l) => new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, children: runs(l, { font, size, bold: true }) }))] : []),
    ...signatureBlock(signers),
  ]
  const doc = new Document({
    creator: 'Smith.ai · APR Lawyers',
    styles: { default: { document: { run: { font, size } } } },
    sections: [
      {
        properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1300, left: 1300, right: 1300, header: 500, footer: 400 } } },
        headers: { first: firstHeader(font), default: nextHeader(logo) },
        footers: { first: footer(firm), default: footer(firm) },
        children,
      },
    ],
  })
  return Packer.toBuffer(doc)
}

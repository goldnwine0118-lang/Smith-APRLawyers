import React from 'react'

// Logo APR Lawyers (versi hitam–perak, "Counsellors At Law") digambar ulang sebagai vektor
// agar tajam di semua ukuran dan mengikuti tema terang/gelap.
export default function Logo({ caption = false, className = '', title = 'APR Lawyers' }) {
  const tiles = [
    { x: 0, fill: '#0c0c0d', ink: '#d9d6d4', ch: 'A' },
    { x: 96, fill: '#d9d6d4', ink: '#0c0c0d', ch: 'P' },
    { x: 192, fill: '#0c0c0d', ink: '#d9d6d4', ch: 'R' },
  ]
  return (
    <svg className={'logo ' + className} viewBox={`0 0 288 ${caption ? 118 : 92}`} role="img" aria-label={title}>
      {tiles.map((t) => (
        <g key={t.ch}>
          <rect x={t.x + 0.75} y="0.75" width="94.5" height="90.5" rx="20" fill={t.fill} stroke="var(--gold)" strokeWidth="1.5" />
          <text x={t.x + 47.5} y="68" textAnchor="middle" fontSize="68" fill={t.ink} style={{ fontFamily: 'var(--serif)', fontWeight: 500 }}>{t.ch}</text>
        </g>
      ))}
      {caption && (
        <text x="144" y="112" textAnchor="middle" fontSize="13" letterSpacing="5.2" fill="currentColor" style={{ fontFamily: 'var(--serif)', fontWeight: 500 }}>COUNSELLORS AT LAW</text>
      )}
    </svg>
  )
}

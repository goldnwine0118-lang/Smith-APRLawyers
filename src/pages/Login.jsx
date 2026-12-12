import React, { useState } from 'react'
import { supabase } from '../supabase'
import { runAuthRequest } from '../auth-feedback'
import Logo from '../Logo'
import { useLang, LangSwitch } from '../i18n'

const VERSION = '2.0'

export default function Login() {
  const [mode, setMode] = useState('masuk')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const { t } = useLang()

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setMsg('')
    let issue
    try {
      issue = await runAuthRequest(() =>
        mode === 'masuk' ? supabase.auth.signInWithPassword({ email, password })
          : mode === 'lupa' ? supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
            : supabase.auth.signUp({ email, password, options: { data: { full_name: name } } }))
    } finally {
      setBusy(false)
    }
    if (issue) setMsg(t(issue))
    else if (mode === 'daftar') setMsg(t('Pendaftaran berhasil. Bila diminta, periksa email untuk konfirmasi, lalu masuk.'))
    else if (mode === 'lupa') setMsg(t('Bila email terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Periksa kotak masuk Anda.'))
  }

  return (
    <div className="login-wrap">
      <aside className="login-hero" style={{ backgroundImage: 'url(/img/hero.jpg)' }}>
        <div className="login-hero-top"><Logo caption className="hero-logo" /></div>
        <p className="login-hero-copy">Your trusted lawyer</p>
        <span className="photo-credit">{t('Foto: Republika')}</span>
      </aside>
      <div className="login">
        <LangSwitch full />
        <Logo className="login-mark" />
        <h1>Smith</h1>
        <p className="muted">{t('Asisten hukum digital APR Lawyers')}</p>
        <form onSubmit={submit}>
          {mode === 'daftar' && <input placeholder={t('Nama lengkap')} value={name} onChange={(e) => setName(e.target.value)} required />}
          <input type="email" placeholder={t('Email')} value={email} onChange={(e) => setEmail(e.target.value)} required />
          {mode !== 'lupa' && <input type="password" placeholder={t('Kata sandi')} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} />}
          <button className="primary" disabled={busy}>{mode === 'masuk' ? t('Masuk') : mode === 'lupa' ? t('Kirim tautan reset') : t('Daftar')}</button>
        </form>
        {msg && <p className="note" role="status">{msg}</p>}
        <div className="login-links">
          <button className="link" disabled={busy} onClick={() => { setMode(mode === 'masuk' ? 'daftar' : 'masuk'); setMsg('') }}>
            {mode === 'masuk' ? t('Belum punya akun? Daftar') : t('Sudah punya akun? Masuk')}
          </button>
          {mode === 'masuk' && <button className="link" disabled={busy} onClick={() => { setMode('lupa'); setMsg('') }}>{t('Lupa kata sandi?')}</button>}
        </div>
        <p className="version-line">Smith {VERSION} · APR Lawyers</p>
      </div>
    </div>
  )
}

// Setelah membuka tautan reset dari email: buat kata sandi baru
export function SetPassword({ onDone }) {
  const { t } = useLang()
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setMsg('')
    if (p1 !== p2) return setMsg(t('Kedua kata sandi tidak sama.'))
    setBusy(true)
    let issue
    try {
      issue = await runAuthRequest(() => supabase.auth.updateUser({ password: p1 }))
    } finally {
      setBusy(false)
    }
    if (issue) return setMsg(t(issue))
    window.history.replaceState(null, '', window.location.pathname)
    onDone()
  }
  return (
    <div className="paid">
      <Logo caption className="paid-logo" />
      <h1>{t('Kata sandi baru')}</h1>
      <form className="stack" onSubmit={submit}>
        <input type="password" placeholder={t('Kata sandi baru (min. 8 karakter)')} value={p1} onChange={(e) => setP1(e.target.value)} required minLength={8} autoComplete="new-password" />
        <input type="password" placeholder={t('Ulangi kata sandi baru')} value={p2} onChange={(e) => setP2(e.target.value)} required minLength={8} autoComplete="new-password" />
        <button className="primary wide" disabled={busy}>{busy ? t('Memproses…') : t('Simpan kata sandi')}</button>
      </form>
      {msg && <p className="error" role="status">{msg}</p>}
    </div>
  )
}

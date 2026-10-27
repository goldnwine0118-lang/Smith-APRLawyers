import React, { useState } from 'react'
import { supabase } from '../supabase'
import Logo from '../Logo'

const T = {
  id: {
    sub: 'Asisten hukum digital APR Lawyers', name: 'Nama lengkap', email: 'Email', pass: 'Kata sandi',
    in: 'Masuk', up: 'Daftar', toUp: 'Belum punya akun? Daftar', toIn: 'Sudah punya akun? Masuk',
    done: 'Pendaftaran berhasil. Bila diminta, periksa email untuk konfirmasi, lalu masuk.',
  },
  en: {
    sub: 'APR Lawyers digital legal assistant', name: 'Full name', email: 'Email', pass: 'Password',
    in: 'Sign in', up: 'Sign up', toUp: "Don't have an account? Sign up", toIn: 'Already have an account? Sign in',
    done: 'Sign-up successful. If asked, check your email to confirm, then sign in.',
  },
}
const getLang = () => { try { return localStorage.getItem('lang') === 'en' ? 'en' : 'id' } catch { return 'id' } }

export default function Login() {
  const [mode, setMode] = useState('masuk')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [lang, setLang] = useState(getLang)
  const t = T[lang]
  const pick = (l) => { setLang(l); document.documentElement.lang = l; try { localStorage.setItem('lang', l) } catch {} }

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setMsg('')
    const { error } =
      mode === 'masuk'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
    setBusy(false)
    if (error) setMsg(error.message)
    else if (mode === 'daftar') setMsg(t.done)
  }

  return (
    <div className="login-wrap">
      <aside className="login-hero" style={{ backgroundImage: 'url(/img/hero.jpg)' }}>
        <div className="login-hero-top"><Logo caption className="hero-logo" /></div>
        <p className="login-hero-copy">Your trusted lawyer</p>
        <span className="photo-credit">Foto: Republika</span>
      </aside>
      <div className="login">
        <div className="lang" role="group" aria-label="Language / Bahasa">
          <button className={lang === 'id' ? 'on' : ''} onClick={() => pick('id')} aria-pressed={lang === 'id'}>Indonesia</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => pick('en')} aria-pressed={lang === 'en'}>English</button>
        </div>
        <Logo className="login-mark" />
        <h1>Smith</h1>
        <p className="muted">{t.sub}</p>
        <form onSubmit={submit}>
          {mode === 'daftar' && <input placeholder={t.name} value={name} onChange={(e) => setName(e.target.value)} required />}
          <input type="email" placeholder={t.email} value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" placeholder={t.pass} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          <button className="primary" disabled={busy}>{mode === 'masuk' ? t.in : t.up}</button>
        </form>
        {msg && <p className="note">{msg}</p>}
        <button className="link" onClick={() => setMode(mode === 'masuk' ? 'daftar' : 'masuk')}>
          {mode === 'masuk' ? t.toUp : t.toIn}
        </button>
      </div>
    </div>
  )
}

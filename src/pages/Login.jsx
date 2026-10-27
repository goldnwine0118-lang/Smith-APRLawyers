import React, { useState } from 'react'
import { supabase } from '../supabase'
import Logo from '../Logo'
import { useLang, LangSwitch } from '../i18n'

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
    const { error } =
      mode === 'masuk'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
    setBusy(false)
    if (error) setMsg(error.message)
    else if (mode === 'daftar') setMsg(t('Pendaftaran berhasil. Bila diminta, periksa email untuk konfirmasi, lalu masuk.'))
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
          <input type="password" placeholder={t('Kata sandi')} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          <button className="primary" disabled={busy}>{mode === 'masuk' ? t('Masuk') : t('Daftar')}</button>
        </form>
        {msg && <p className="note">{msg}</p>}
        <button className="link" onClick={() => setMode(mode === 'masuk' ? 'daftar' : 'masuk')}>
          {mode === 'masuk' ? t('Belum punya akun? Daftar') : t('Sudah punya akun? Masuk')}
        </button>
      </div>
    </div>
  )
}

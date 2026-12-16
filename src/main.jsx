import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import Logo from './Logo'
import { supabase } from './supabase'
import { LangProvider, useLang, LangSwitch } from './i18n'
import './styles.css'

function SetupRequired() {
  const { t } = useLang()
  return (
    <main className="login">
      <Logo caption className="login-mark" />
      <h1>Smith</h1>
      <p role="alert">{t('Konfigurasi Supabase belum lengkap.')}</p>
      <p className="muted small">{t('Minta administrator mengatur kedua variabel ini lalu membangun ulang aplikasi.')}</p>
      <p className="card small"><code>VITE_SUPABASE_URL</code><br /><code>VITE_SUPABASE_ANON_KEY</code></p>
      <LangSwitch />
    </main>
  )
}

createRoot(document.getElementById('root')).render(
  <LangProvider>{supabase ? <App /> : <SetupRequired />}</LangProvider>
)

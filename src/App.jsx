import React, { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Login from './pages/Login'
import Obrolan from './pages/Obrolan'
import Kasus from './pages/Kasus'
import Perpustakaan from './pages/Perpustakaan'
import Memori from './pages/Memori'
import Kantor from './pages/Kantor'
import Logo from './Logo'
import { useLang, LangSwitch } from './i18n'

const TABS = [
  ['obrolan', 'Obrolan'],
  ['kasus', 'Kasus'],
  ['perpustakaan', 'Draft'],
  ['memori', 'Memori'],
  ['kantor', 'Kantor'],
]

export default function App() {
  const { t } = useLang()
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [tab, setTab] = useState('obrolan')
  const [openConv, setOpenConv] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return setProfile(null)
    supabase.from('profiles').select('*').eq('id', session.user.id).single().then(({ data }) => setProfile(data))
  }, [session])

  if (new URLSearchParams(window.location.search).get('pembayaran') === 'selesai') {
    return (
      <div className="paid">
        <Logo caption className="paid-logo" />
        <h1>{t('Terima kasih')}</h1>
        <p className="muted">{t('Pembayaran Anda sedang diverifikasi. Kantor kami akan mengonfirmasi setelah dana diterima.')}</p>
        <LangSwitch full />
      </div>
    )
  }
  if (session === undefined) return <div className="splash">Smith</div>
  if (!session) return <Login />
  if (!profile) return <div className="splash">{t('Memuat…')}</div>

  const isClient = profile.role === 'client'
  const tabs = isClient ? TABS.slice(0, 1) : TABS

  const goConversation = (id) => { setOpenConv(id); setTab('obrolan') }

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <Logo className="brand-logo" />
          <span className="brand-name">Smith<small>APR Lawyers</small></span>
        </div>
        <div className="row"><LangSwitch /><button className="link" onClick={() => supabase.auth.signOut()}>{t('Keluar')}</button></div>
      </header>
      <main>
        {tab === 'obrolan' && <Obrolan profile={profile} openId={openConv} onOpened={() => setOpenConv(null)} />}
        {tab === 'kasus' && <Kasus profile={profile} onConversation={goConversation} />}
        {tab === 'perpustakaan' && <Perpustakaan />}
        {tab === 'memori' && <Memori profile={profile} />}
        {tab === 'kantor' && <Kantor profile={profile} />}
      </main>
      {!isClient && (
        <nav className="tabs">
          {tabs.map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(label)}</button>
          ))}
        </nav>
      )}
    </div>
  )
}

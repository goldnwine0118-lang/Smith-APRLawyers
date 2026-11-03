import React, { Suspense, lazy, useEffect, useState } from 'react'
import { supabase } from './supabase'
import Login, { SetPassword } from './pages/Login'

// Halaman setelah login dimuat terpisah agar halaman login ringan
const Beranda = lazy(() => import('./pages/Beranda'))
const Obrolan = lazy(() => import('./pages/Obrolan'))
const Kasus = lazy(() => import('./pages/Kasus'))
const Perpustakaan = lazy(() => import('./pages/Perpustakaan'))
const Memori = lazy(() => import('./pages/Memori'))
const Kantor = lazy(() => import('./pages/Kantor'))
import Logo from './Logo'
import { useLang, LangSwitch } from './i18n'

export const VERSION = '2.0'

const TABS = [
  ['beranda', 'Beranda'],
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
  const [tab, setTab] = useState('beranda')
  const [openConv, setOpenConv] = useState(null)
  const [openMatter, setOpenMatter] = useState(null)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return setProfile(null)
    supabase.from('profiles').select('*').eq('id', session.user.id).single().then(({ data }) => {
      setProfile(data)
      if (data?.role === 'client') setTab('obrolan')
    })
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
  if (session === undefined) return <div className="splash">Smith.ai</div>
  if (recovery && session) return <SetPassword onDone={() => setRecovery(false)} />
  if (!session) return <Login />
  if (!profile) return <div className="splash">{t('Memuat…')}</div>

  const isClient = profile.role === 'client'
  const goConversation = (id) => { setOpenConv(id); setTab('obrolan') }
  const goMatter = (id, sub) => { setOpenMatter({ id, sub }); setTab('kasus') }

  return (
    <div className={'shell' + (isClient ? ' solo' : '')}>
      <header className="top">
        <div className="brand">
          <Logo className="brand-logo" />
          <span className="brand-name">Smith.ai<small>APR Lawyers</small></span>
        </div>
        <div className="row"><LangSwitch /><button className="link" onClick={() => supabase.auth.signOut()}>{t('Keluar')}</button></div>
      </header>
      <main>
        <Suspense fallback={<section className="page"><p className="muted">{t('Memuat…')}</p></section>}>
        {tab === 'beranda' && <Beranda profile={profile} onOpenMatter={goMatter} onChat={() => setTab('obrolan')} />}
        {tab === 'obrolan' && <Obrolan profile={profile} openId={openConv} onOpened={() => setOpenConv(null)} />}
        {tab === 'kasus' && <Kasus profile={profile} onConversation={goConversation} target={openMatter} onOpened={() => setOpenMatter(null)} />}
        {tab === 'perpustakaan' && <Perpustakaan />}
        {tab === 'memori' && <Memori profile={profile} />}
        {tab === 'kantor' && <Kantor profile={profile} />}
        </Suspense>
      </main>
      {!isClient && (
        <nav className="tabs" style={{ '--n': TABS.length }}>
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(label)}</button>
          ))}
          <span className="version">Smith.ai {VERSION}</span>
        </nav>
      )}
    </div>
  )
}

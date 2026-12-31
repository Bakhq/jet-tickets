import './MobileNavigation.css'
import Appearance from './Appearance.jsx'
import {useLanguage,switchLanguage} from '../lib/language.js'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import JetLogo from './JetLogo.jsx'
import { useAuth } from '../context/AuthContext.jsx'

function initialsOf(profile, email) {
  return profile?.full_name?.trim().split(/\s+/).slice(0, 2).map(p=>p[0].toUpperCase()).join('') || (email || '?')[0].toUpperCase()
}

const NAV_ITEMS = [
  { label: 'Афиша', to: '/catalog', key: 'catalog' },
  { label: 'Календарь', to: '/calendar', key: 'calendar' },
  { label: 'Артисты', to: '/artists', key: 'artists' },
  { label: 'Сообщество', to: '/community', key: 'community' },
  { label: 'Избранное', to: '/favorites', key: 'favorites' },
  { label: 'Организаторам', to: '/organizers', key: 'organizers' },
]
const paths={
  home:'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3Z',
  catalog:'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  calendar:'M4 6h16v15H4zM8 3v6M16 3v6M4 11h16',
  favorites:'M12 20 4.7 12.7a4.5 4.5 0 0 1 6.4-6.4l.9.9.9-.9a4.5 4.5 0 0 1 6.4 6.4Z',
  account:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  install:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
}
function NavIcon({name}) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
function currentSection(pathname) {
  const part=pathname.split('/')[1]
  return ({events:'catalog',organizer:'organizers',organizers:'organizers',auth:'account'})[part]||part||'home'
}
function NavLinks({ active }) {
  const {t,lang}=useLanguage()
  return <nav lang={lang} aria-label="Основная навигация" className="hidden xl:flex items-center gap-4 xl:gap-6 text-[14px]">
    {NAV_ITEMS.map(({label,to,key})=><Link key={key} to={to} aria-current={active===key?'page':undefined} className={active===key?'font-semibold text-ink':'font-medium text-[#4A473F] hover:text-ink-2'}>{t(label)}</Link>)}
  </nav>
}
function MobileDock({ active, signedIn, close }) {
  const {t,lang}=useLanguage()
  const items=[
    {label:'Главная',to:'/',key:'home'},
    NAV_ITEMS[0],NAV_ITEMS[1],NAV_ITEMS[4],
    {label:signedIn?'Профиль':'Войти',to:signedIn?'/account':'/auth',key:'account'},
  ]
  return <nav lang={lang} aria-label="Быстрые разделы" className="jet-mobile-dock">
    {items.map(({label,to,key})=><Link key={key} to={to} onClick={close} aria-current={active===key?'page':undefined}><span className="dock-icon"><NavIcon name={key}/></span><span>{t(label)}</span></Link>)}
  </nav>
}

export default function Header({ variant = 'public', active }) {
  const {t,lang}=useLanguage()
  const location=useLocation()
  const current=active||currentSection(location.pathname)
  const [menuOpen,setMenuOpen]=useState(false)
  const menuToggle=useRef(null)
  const header=useRef(null)
  const {session,profile,isAdmin}=useAuth()
  const signedIn=Boolean(session&&!session.user?.is_anonymous)
  const firstName=profile?.full_name?.trim().split(/\s+/)[0]||'Аккаунт'
  const inAdmin=location.pathname==='/admin'||location.pathname.startsWith('/admin/')
  useEffect(()=>{setMenuOpen(false)},[location.key])
  useEffect(()=>{
    if(!menuOpen)return
    const mq=window.matchMedia('(min-width: 1280px)')
    const dismiss=e=>{if(e.key==='Escape'){setMenuOpen(false);menuToggle.current?.focus()}}
    const outside=e=>{if(!header.current?.contains(e.target))setMenuOpen(false)}
    const resize=()=>{if(mq.matches)setMenuOpen(false)}
    document.addEventListener('keydown',dismiss)
    document.addEventListener('pointerdown',outside)
    if(mq.addEventListener)mq.addEventListener('change',resize)
    else mq.addListener?.(resize)
    return()=>{document.removeEventListener('keydown',dismiss);document.removeEventListener('pointerdown',outside);if(mq.removeEventListener)mq.removeEventListener('change',resize);else mq.removeListener?.(resize)}
  },[menuOpen])
  const close=()=>setMenuOpen(false)
  return <header ref={header} className="jet-header bg-cream relative">
    <div className="jet-header-inner max-w-[1440px] mx-auto flex items-center justify-between h-16 sm:h-[84px] px-5 sm:px-12">
      <Link to="/" onClick={close} className="jet-header-brand"><JetLogo size={31} textClass="text-lg sm:text-2xl"/></Link>
      {variant==='public'&&<NavLinks active={current}/>}
      <div className="jet-header-actions flex items-center gap-3 sm:gap-5">
        <Appearance lang={lang}/>
        <button className="jet-locale min-h-11 min-w-11 rounded-xl border border-border font-semibold text-sm" onClick={switchLanguage}
          title="Русский / Тоҷикӣ" aria-label={lang==='ru'?'Переключить на тоҷикӣ':'Переключить на русский'}>{lang==='ru'?'TJ':'RU'}</button>
        {!signedIn&&<Link to="/auth" className="hidden xl:inline text-[15px] font-medium text-[#4A473F] hover:text-ink-2">{t('Войти')}</Link>}
        <Link to="/catalog" className="jet-header-cta bg-teal text-ink font-semibold text-sm sm:text-[15px] px-4 py-[9px] sm:px-[18px] sm:py-[10px] rounded-[10px] hover:opacity-85">{t('Найти события')}</Link>
        {signedIn&&<>
          <Link to="/account?section=notifications" aria-label="Уведомления" title="Уведомления" className="jet-header-icon rounded-xl text-ink-2 hover:bg-teal/10"><NavIcon name="bell"/></Link>
          {isAdmin&&<Link to="/admin" className="jet-admin-link hidden xl:inline text-sm font-semibold">Управление</Link>}
          <Link to="/account" aria-label="Личный кабинет" className="jet-header-account flex items-center gap-2">
            <span className="w-8 h-8 sm:w-[34px] sm:h-[34px] rounded-full bg-teal-band text-teal text-sm font-bold flex items-center justify-center">{initialsOf(profile,session.user?.email)}</span>
            <span className="hidden sm:inline text-sm font-semibold text-ink-2 truncate max-w-[100px]">{firstName}</span>
          </Link>
        </>}
        <button ref={menuToggle} className="premium-menu-toggle xl:hidden flex flex-col shrink-0" aria-label="Меню" aria-expanded={menuOpen} aria-controls={menuOpen?'jet-mobile-menu':undefined} onClick={()=>setMenuOpen(v=>!v)}><span className="h-[1.8px] bg-ink-2 rounded"/><span className="h-[1.8px] bg-ink-2 rounded"/><span className="h-[1.8px] bg-ink-2 rounded"/></button>
      </div>
    </div>
    {menuOpen&&<nav id="jet-mobile-menu" aria-label="Мобильная навигация" className="premium-mobile-menu xl:hidden absolute inset-x-0 top-full border-b border-border shadow-lg z-20 px-5 py-3 flex flex-col gap-1">
      {NAV_ITEMS.map(({label,to,key})=><Link key={key} to={to} onClick={close} aria-current={current===key?'page':undefined} className="font-medium text-[#4A473F]">{t(label)}</Link>)}
      <Link to="/install" onClick={close}><NavIcon name="install"/>{t('Установить приложение')}</Link>
      {signedIn&&isAdmin&&<Link to="/admin" onClick={close} aria-current={inAdmin?'page':undefined}>Управление</Link>}
      <Link to={signedIn?'/account':'/auth'} onClick={close}>{t(signedIn?'Личный кабинет':'Войти')}</Link>
    </nav>}
    {!inAdmin&&<MobileDock active={current} signedIn={signedIn} close={close}/>}
  </header>
}


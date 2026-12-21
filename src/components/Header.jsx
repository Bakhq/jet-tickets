import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import JetLogo from './JetLogo.jsx'
import { useAuth } from '../context/AuthContext.jsx'

function initialsOf(profile, email) {
  if (profile?.full_name) {
    return profile.full_name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('')
  }
  return (email || '?')[0].toUpperCase()
}

const NAV_ITEMS = [
  { label: 'Афиша', to: '/catalog', key: 'catalog' },
  { label: 'Календарь', to: '/calendar', key: 'calendar' },
  { label: 'Артисты', to: '/artists', key: 'artists' },
  { label: 'Сообщество', to: '/community', key: 'community' },
  { label: 'Избранное', to: '/favorites', key: 'favorites' },
  { label: 'Организаторам', to: '/organizer', key: 'organizers' },
]

function NavLinks({ active }) {
  return (
    <nav aria-label="Основная навигация" className="hidden xl:flex items-center gap-4 xl:gap-6 text-[14px]">
      {NAV_ITEMS.map(({ label, to, key }) => (
        <Link
          key={key}
          to={to}
          aria-current={active === key ? "page" : undefined}
          className={`hover:text-ink-2 transition-colors ${
            active === key ? 'font-semibold text-ink' : 'font-medium text-[#4A473F]'
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}

// variant: 'public' (full nav) | 'account' (no nav links). Either way, the
// identity slot on the right (Войти vs. avatar) follows the real auth state.
export default function Header({ variant = 'public', active }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuToggle = useRef(null)
  useEffect(() => {
    if (!menuOpen) return
    const close = e => { if (e.key === 'Escape') { setMenuOpen(false); menuToggle.current?.focus() } }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [menuOpen])
  const { session, profile, isAdmin } = useAuth()
  const firstName = profile?.full_name?.split(' ')[0] || 'Аккаунт'

  return (
    <header className="jet-header bg-cream relative">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between h-16 sm:h-[84px] px-5 sm:px-12">
        <Link to="/" onClick={() => setMenuOpen(false)}>
          <JetLogo size={31} textClass="text-lg sm:text-2xl" />
        </Link>

        {variant === 'public' && <NavLinks active={active} />}

        <div className="flex items-center gap-3 sm:gap-5">
          {session ? (
            <>
              <Link
                to="/catalog"
                className="hidden sm:inline-flex bg-teal text-ink font-semibold text-sm px-[18px] py-[10px] rounded-[10px] hover:opacity-85 transition-opacity"
              >
                Найти события
              </Link>
              {!session.user?.is_anonymous&&<Link to="/account?section=notifications" aria-label="Уведомления" title="Уведомления" className="shrink-0 p-1.5 rounded-lg text-ink-2 hover:bg-teal/10"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></Link>}
              {isAdmin&&<Link to="/admin" className="text-sm font-semibold">Управление</Link>}
              <Link to="/account" className="flex items-center gap-2">
                <span className="w-8 h-8 sm:w-[34px] sm:h-[34px] rounded-full bg-teal-band text-teal text-sm font-bold flex items-center justify-center">
                  {initialsOf(profile, session.user?.email)}
                </span>
                <span className="hidden sm:inline text-sm font-semibold text-ink-2">{firstName}</span>
              </Link>
              <button ref={menuToggle} className="premium-menu-toggle xl:hidden flex flex-col shrink-0" aria-label="Меню" aria-expanded={menuOpen} aria-controls="jet-mobile-menu" onClick={()=>setMenuOpen(v=>!v)}><span className="h-[1.8px] bg-ink-2 rounded"/><span className="h-[1.8px] bg-ink-2 rounded"/><span className="h-[1.8px] bg-ink-2 rounded"/></button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="hidden xl:inline text-[15px] font-medium text-[#4A473F] hover:text-ink-2 transition-colors"
              >
                Войти
              </Link>
              <Link
                to="/catalog"
                className="bg-teal text-ink font-semibold text-sm sm:text-[15px] px-4 py-[9px] sm:px-[22px] sm:py-[11px] rounded-[10px] hover:opacity-85 transition-opacity"
              >
                Найти события
              </Link>
              <button
                ref={menuToggle}
                className="premium-menu-toggle xl:hidden flex flex-col shrink-0"
                aria-label="Меню"
                aria-expanded={menuOpen} aria-controls="jet-mobile-menu"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <span className="h-[1.8px] bg-ink-2 rounded" />
                <span className="h-[1.8px] bg-ink-2 rounded" />
                <span className="h-[1.8px] bg-ink-2 rounded" />
              </button>
            </>
          )}
        </div>
      </div>

      {menuOpen && (
        <nav id="jet-mobile-menu" aria-label="Мобильная навигация" className="premium-mobile-menu xl:hidden absolute inset-x-0 top-full border-b border-border shadow-lg z-20 px-5 py-3 flex flex-col gap-1">
          {NAV_ITEMS.map(({ label, to, key }) => (
            <Link
              key={key}
              to={to}
              aria-current={active === key ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
              className={`py-2 text-[15px] ${
                active === key ? 'font-semibold text-ink' : 'font-medium text-[#4A473F]'
              }`}
            >
              {label}
            </Link>
          ))}
          <Link
            to={session ? '/account' : '/auth'}
            onClick={() => setMenuOpen(false)}
            className="py-2 text-[15px] font-medium text-[#4A473F]"
          >
            {session ? 'Личный кабинет' : 'Войти'}
          </Link>
        </nav>
      )}
    </header>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import JetMark from '../components/JetMark.jsx'
import { getEvent, listEvents } from '../lib/api.js'

import FreeRegistration from '../components/FreeRegistration.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { dateKey } from '../lib/discovery.js'

import TelegramNotice from '../components/TelegramNotice.jsx'
import FavoriteButton from '../components/FavoriteButton.jsx'
import {setSeo} from '../lib/seo.js'
import {recordEventView} from '../lib/platform.js'
import {downloadEventIcs} from '../lib/calendar.js'
import {listArtists,listArtistLinks} from '../lib/culture.js'
import { getOrganizerProfile } from '../lib/community.js'

// "Share as?" menu targets — deep-linking to each service's own share/compose
// URL, so no SDK or app registration is needed for any of them.
const SHARE_TARGETS = [
  {
    key: 'telegram',
    label: 'Telegram',
    color: '#2AABEE',
    href: (url, text) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    color: '#25D366',
    href: (url, text) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  },
  {
    key: 'vk',
    label: 'ВКонтакте',
    color: '#0077FF',
    href: (url, text) => `https://vk.com/share.php?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`,
  },
]

export default function EventDetail() {
  const { id } = useParams()
  const { user } = useAuth()

  const [event, setEvent] = useState(null)
  const [similar, setSimilar] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [publicOrganizer, setPublicOrganizer] = useState(null)
  const [artists,setArtists] = useState([])
  const [toast, setToast] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setNotFound(false)
    setLoadError(false)
    setEvent(null)
    Promise.all([getEvent(id), listEvents().catch(()=>[])])
      .then(([ev, all]) => {
        if (!active) return
        if (!ev || (ev.status !== 'active' && ev.organizerId !== user?.id)) {
          setNotFound(true)
          return
        }
        setEvent(ev)
        setSimilar(all.filter(e=>e.id!==ev.id && e.rawDate>=dateKey()).sort((a,b)=>Number(b.category===ev.category)-Number(a.category===ev.category)).slice(0,4))
      })
      .catch(() => active && setLoadError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [id, user?.id, attempt])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(()=>{
    let active=true;setPublicOrganizer(null)
    if(event?.organizerId)getOrganizerProfile(event.organizerId).then(p=>{if(active)setPublicOrganizer(p)}).catch(()=>{})
    return()=>{active=false}
  },[event?.organizerId])

  useEffect(()=>{let active=true;setArtists([]);if(event?.dbId)Promise.all([listArtists(),listArtistLinks()]).then(([rows,links])=>{if(active)setArtists(rows.filter(a=>links.some(l=>l.artist_slug===a.slug&&l.event_id===event.dbId)))}).catch(()=>{});return()=>{active=false}},[event?.dbId])

  useEffect(()=>{if(event?.dbId)recordEventView(event)},[event?.dbId,event?.status])

  const copyLink = async (url) => {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url)
        setToast('Ссылка скопирована')
        return
      } catch {
        // fall through to the legacy copy method below
      }
    }
    // The Clipboard API only exists in a secure context (HTTPS), so on a
    // plain-HTTP origin navigator.clipboard is undefined entirely — this
    // legacy textarea+execCommand trick still works there.
    try {
      const textarea = document.createElement('textarea')
      textarea.value = url
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
      const copied = document.execCommand('copy')
      document.body.removeChild(textarea)
      setToast(copied ? 'Ссылка скопирована' : 'Не удалось скопировать ссылку')
    } catch {
      setToast('Не удалось скопировать ссылку')
    }
  }

  useEffect(()=>{if(event?.status==='active')setSeo('/events/'+event.id,event.title+' — Jetūna',[event.date,event.city,event.description].filter(Boolean).join(' · ').slice(0,200),event.coverImageUrl)},[event])
  const publicUrl = event ? 'https://jetona.ru/events/'+encodeURIComponent(event.id)+'/' : ''
  const openShare = () => {if(event?.status==='active')setShareOpen(true)}
  const shareToTarget = (target) => {
    window.open(target.href(publicUrl, `${event.title} — ${event.date}, ${event.time} · ${event.city}`), '_blank', 'noopener,noreferrer')
    setShareOpen(false)
  }
  useEffect(()=>{
    if(!shareOpen)return
    const close=e=>{if(e.key==='Escape')setShareOpen(false)}
    window.addEventListener('keydown',close)
    return()=>window.removeEventListener('keydown',close)
  },[shareOpen])
  useEffect(()=>{setShareOpen(false)},[id])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header variant="public" active="catalog" />
        <div className="flex-1 flex items-center justify-center px-5 py-20 text-center text-muted text-sm">
          Загрузка…
        </div>
        <Footer />
      </div>
    )
  }

  if (loadError || notFound || !event) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header variant="public" active="catalog" />
        <div className="flex-1 flex items-center justify-center px-5 py-20 text-center">
          <div>
            <div className="text-2xl font-bold text-ink-2 mb-3">{loadError ? 'Не удалось загрузить событие' : 'Событие не найдено'}</div>
            {loadError && <button className="rsvp-secondary mb-4" onClick={()=>setAttempt(n=>n+1)}>Повторить попытку</button>}
            <Link to="/catalog" className="text-teal-deep font-semibold">
              ← Вернуться в каталог
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    )
  }

  return (
    <div className="jet-discovery min-h-screen flex flex-col">
      <Header variant="public" active="catalog" />

      {/* HERO */}
      <div className="relative bg-ink overflow-hidden">
        {event.coverImageUrl ? (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${event.coverImageUrl})` }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink from-10% via-ink/75 via-55% to-ink/25" />
          </>
        ) : (
          <>
            <div
              className="absolute -top-40 -right-24 w-[520px] h-[520px] pointer-events-none"
              style={{ background: 'radial-gradient(closest-side, rgba(20,207,190,0.2), rgba(20,207,190,0) 70%)' }}
            />
            <div className="hidden sm:block absolute -top-8 -right-5 opacity-[0.08] pointer-events-none">
              <JetMark size={360} />
            </div>
          </>
        )}
        <div className="relative max-w-[1440px] mx-auto px-5 sm:px-12 py-7 sm:py-14 pb-8 sm:pb-16">
          <div className="text-xs sm:text-[13px] text-muted-dark mb-3.5 sm:mb-5">
            <Link to="/">Главная</Link> / <Link to="/catalog">Афиша</Link> / <span className="text-muted-light">{event.category}</span>
          </div>
          <div className="flex items-start justify-between gap-10 flex-wrap">
            <div className="max-w-[760px]">
              <div className="inline-block text-[10px] sm:text-[11px] font-semibold tracking-wide uppercase text-ink bg-teal px-3 py-[5px] rounded-md mb-3.5 sm:mb-5">
                {event.category}
              </div>
              <h1 className="text-[28px] sm:text-[46px] font-bold tracking-tight leading-[1.1] text-cream mb-4 sm:mb-6">
                {event.title}
              </h1>
              <div className="flex flex-col gap-2 sm:gap-2.5">
                <div className="flex items-center gap-2.5 text-[13.5px] sm:text-[15px] text-[#D8D4C9]">
                  <span className="text-teal">●</span> {event.date}, {event.time}
                </div>
                <div className="flex items-center gap-2.5 text-[13.5px] sm:text-[15px] text-[#D8D4C9]">
                  <span className="text-teal">●</span> {[event.city, event.venue, event.address].filter(Boolean).join(' · ')}
                </div>
                <div className="flex items-center gap-2.5 text-[13.5px] sm:text-[15px] text-[#D8D4C9]">
                  <span className="text-teal">●</span> {event.ageRating}
                </div>
              </div>
            </div>
            <div className="flex gap-2.5 sm:gap-3 shrink-0">
              <FavoriteButton key={event.dbId+':'+(user?.id||'guest')} event={event} onMessage={setToast}/>
              <button
                type="button"
                onClick={openShare}
                disabled={event.status!=='active'}
                aria-label="Поделиться"
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-[10px] border border-white/[0.14] flex items-center justify-center hover:bg-white/[0.06] transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="6" cy="12" r="2.4" stroke="#F5F3EF" strokeWidth="1.5" />
                  <circle cx="18" cy="6" r="2.4" stroke="#F5F3EF" strokeWidth="1.5" />
                  <circle cx="18" cy="18" r="2.4" stroke="#F5F3EF" strokeWidth="1.5" />
                  <line x1="8.1" y1="11" x2="15.9" y2="7" stroke="#F5F3EF" strokeWidth="1.5" />
                  <line x1="8.1" y1="13" x2="15.9" y2="17" stroke="#F5F3EF" strokeWidth="1.5" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CONTENT */}
      <div className="max-w-[1440px] mx-auto w-full px-5 sm:px-12 py-8 sm:py-14 grid lg:grid-cols-[1.6fr_1fr] gap-8 sm:gap-12 items-start">
        {/* LEFT */}
        <div className="order-2 lg:order-1">
          <div className="text-lg sm:text-[22px] font-bold text-ink-2 mb-3 sm:mb-4">О событии</div>
          <p className="text-sm sm:text-[15px] leading-[1.7] text-[#4A473F] mb-7 sm:mb-8">
            {event.description || 'Организатор пока не добавил описание.'}
          </p>

          {event.status==='active'&&event.rawDate>=dateKey()&&<TelegramNotice event={event}/>}
          {event.notes.length > 0 && <>
          <div className="text-lg sm:text-[22px] font-bold text-ink-2 mb-3 sm:mb-4">Что нужно знать</div>
          <div className="flex flex-col gap-2.5 sm:gap-3 mb-7 sm:mb-8">
            {event.notes.map((note) => (
              <div key={note} className="text-[13.5px] sm:text-sm leading-relaxed text-[#4A473F]">
                — {note}
              </div>
            ))}
          </div>

          </>}
          {artists.map(a=><div key={a.slug} className="community-organizer-inline mb-4"><div><span className="text-xs text-muted">Артист</span><h2 className="text-lg font-bold">{a.display_name}</h2></div><Link className="inline-action" to={'/artists/'+a.slug}>Страница ↗</Link></div>)}
          <button className="secondary-action mb-6" onClick={()=>downloadEventIcs(event)}>Добавить в мой календарь</button>
          {publicOrganizer && <div className="community-organizer-inline mb-8"><div><span className="text-xs text-muted">Организатор</span><h2 className="text-lg font-bold">{publicOrganizer.display_name}</h2></div><Link className="inline-action" to={`/organizers/${publicOrganizer.organizer_id}`}>Страница ↗</Link></div>}
          <div className="text-lg sm:text-[22px] font-bold text-ink-2 mb-3 sm:mb-4">Место проведения</div>
          <div className="text-[13px] sm:text-sm text-muted-2 mb-3.5">
            {[event.city, event.venue, event.address].filter(Boolean).join(' · ')}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href={`https://yandex.ru/maps/?text=${encodeURIComponent(
                [event.venue, event.address, event.city].filter(Boolean).join(', ')
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-2 border border-border-2 rounded-[10px] px-3.5 py-2 hover:bg-[#F0EEE6] transition-colors"
            >
              Яндекс.Карты
            </a>
            <a
              href={`https://2gis.ru/search/${encodeURIComponent(
                [event.venue, event.address, event.city].filter(Boolean).join(', ')
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-2 border border-border-2 rounded-[10px] px-3.5 py-2 hover:bg-[#F0EEE6] transition-colors"
            >
              2ГИС
            </a>
          </div>
        </div>

        <FreeRegistration key={event.dbId + ':' + (user?.id || 'guest')} event={event}/>
      </div>

      {/* SIMILAR */}
      {similar.length > 0 && (
        <div className="max-w-[1440px] mx-auto w-full px-5 sm:px-12 pb-10 sm:pb-16">
          <div className="text-xl sm:text-2xl font-bold text-ink-2 mb-5 sm:mb-6">Похожие события</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {similar.map((e) => (
              <Link
                key={e.id}
                to={`/events/${e.id}`}
                className="bg-white border border-border rounded-2xl overflow-hidden hover:shadow-[0_12px_28px_rgba(11,10,13,0.08)] transition-shadow"
              >
                <div
                  className="h-[110px] sm:h-[130px] flex items-center justify-center bg-cover bg-center"
                  style={
                    e.coverImageUrl
                      ? { backgroundImage: `url(${e.coverImageUrl})` }
                      : { background: `linear-gradient(160deg, ${e.gradient[0]}, ${e.gradient[1]})` }
                  }
                >
                  {!e.coverImageUrl && <JetMark size={38} />}
                </div>
                <div className="p-3.5 sm:p-4">
                  <div className="text-sm sm:text-[15px] font-semibold text-ink-2 mb-1">{e.title}</div>
                  <div className="text-[11.5px] sm:text-xs text-muted mb-2.5">
                    {e.date} · {e.city}
                  </div>
                  <span className="text-[13px] sm:text-sm font-bold text-ink-2">
                    {e.freeRegistrationEnabled ? 'Бесплатная регистрация' : 'Подробнее'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <Footer />

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-ink text-cream text-[13px] font-medium px-4 py-2.5 rounded-[10px] shadow-[0_12px_28px_rgba(11,10,13,0.28)] z-50">
          {toast}
        </div>
      )}

      {shareOpen && (
        <div
          className="fixed inset-0 bg-ink/60 flex items-center justify-center z-50 px-5"
          onClick={() => setShareOpen(false)}
        >
          <div role="dialog" aria-modal="true" aria-label="Поделиться афишей" className="bg-white rounded-2xl p-6 max-w-[340px] w-full" onClick={(e) => e.stopPropagation()}>
            <div className="text-base font-semibold text-ink-2 mb-4 text-center">Поделиться как?</div>
            <div className="flex flex-col gap-2">
              {typeof navigator.share==='function'&&<button className="secondary-action" onClick={()=>{navigator.share({title:event.title,text:event.date,url:publicUrl}).catch(()=>{});setShareOpen(false)}}>Другие приложения</button>}
              {SHARE_TARGETS.map((target) => (
                <button
                  key={target.key}
                  type="button"
                  onClick={() => shareToTarget(target)}
                  className="flex items-center gap-3 rounded-[10px] border border-border-2 px-3.5 py-3 text-sm font-semibold text-ink-2 hover:bg-[#F0EEE6] transition-colors"
                >
                  <span
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ background: target.color }}
                  >
                    {target.label[0]}
                  </span>
                  {target.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  copyLink(publicUrl)
                  setShareOpen(false)
                }}
                className="flex items-center gap-3 rounded-[10px] border border-border-2 px-3.5 py-3 text-sm font-semibold text-ink-2 hover:bg-[#F0EEE6] transition-colors"
              >
                <span className="w-8 h-8 rounded-full bg-ink flex items-center justify-center shrink-0">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                    <rect x="9" y="9" width="10" height="10" rx="2" stroke="#F5F3EF" strokeWidth="1.6" />
                    <path
                      d="M6 15 H5 A2 2 0 0 1 3 13 V5 A2 2 0 0 1 5 3 H13 A2 2 0 0 1 15 5 V6"
                      stroke="#F5F3EF"
                      strokeWidth="1.6"
                    />
                  </svg>
                </span>
                Скопировать ссылку
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShareOpen(false)}
              className="mt-4 w-full border border-border-2 rounded-[10px] py-2.5 text-sm font-semibold text-ink-2 hover:bg-[#F0EEE6] transition-colors"
            >
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

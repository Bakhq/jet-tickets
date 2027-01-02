import {EventPlan} from '../components/CommunityTools.jsx'
import {Feedback} from '../components/AudienceFeedback.jsx'
import {useConcertSale} from '../lib/useConcertSale.js'
import BandSlide from '../components/BandSlide.jsx'
import EventLineup from '../components/EventLineup.jsx'
import {sessions} from '../lib/lineup.js'
import {ReportEvent} from '../components/Safety.jsx'
import TicketHold from '../components/TicketHold.jsx'
import { useLanguage, eventDate } from '../lib/language.js'
import EventCountdown from '../components/EventCountdown.jsx'
import BackupSchedule,{recoverCover} from '../components/BackupSchedule.jsx'
import PosterDownload from "../components/PosterDownload.jsx"
import { publicNotes } from '../lib/eventCopy.js'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import JetMark from '../components/JetMark.jsx'
import { getEvent, listEvents } from '../lib/api.js'

import FreeRegistration from '../components/FreeRegistration.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { dateKey } from '../lib/discovery.js'

import FavoriteButton from '../components/FavoriteButton.jsx'
import {setSeo} from '../lib/seo.js'
import {recordEventView} from '../lib/platform.js'
import CalendarReminder from '../components/CalendarReminder.jsx'
import {listArtists,listArtistLinks} from '../lib/culture.js'
import { getOrganizerProfile } from '../lib/community.js'

// "Share as?" menu targets — deep-linking to each service's own share/compose
// URL, so no SDK or app registration is needed for any of them.
const SHARE_TARGETS = [
  {key:'facebook',label:'Facebook',color:'#1877F2',href:url=>'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url)},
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
  const {t,lang} = useLanguage()
  const { user } = useAuth()

  const [event, setEvent] = useState(null)
  const salesOpen=useConcertSale(event?.id)
  const concertCheckout = Boolean(salesOpen && event?.id==='bakhrom-kodir-kvartirnik-2027' && event.status==='active' && !event.freeRegistrationEnabled &&
    event.priceFrom===2000 && event.rawDate>=dateKey())
  const paused=event?.id==='bakhrom-kodir-kvartirnik-2027'&&!salesOpen&&!event.freeRegistrationEnabled&&event.status==='active'&&event.rawDate>=dateKey()
  const buyText=lang==='tg'?'Харидани чипта · 2 000 ₽':'Купить билет · 2 000 ₽'
  const [dates,setDates]=useState([])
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
    getEvent(id)
      .then(ev => {
        if (!active) return
        if (!ev || (ev.status !== 'active' && ev.organizerId !== user?.id)) {
          setNotFound(true)
          return
        }
        setEvent(ev)
        setSimilar([])
        setDates([])
        listEvents().then(all=>{if(!active)return
          const group=sessions(ev,all,dateKey())
          setDates(group)
          setSimilar(all.filter(e=>!group.some(s=>s.id===e.id)&&e.id!==ev.id && e.rawDate>=dateKey()).sort((a,b)=>Number(b.category===ev.category)-Number(a.category===ev.category)).slice(0,4))}).catch(()=>{})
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
        return true
      } catch {
        // fall through to the legacy copy method below
      }
    }
    setToast('Выделите ссылку и скопируйте её вручную')
    return false
  }

  useEffect(()=>{if(event?.status==='active')setSeo('/events/'+event.id,t(event.title)+' — Jetūna',[event.date,event.city,t(event.description)].filter(Boolean).join(' · ').slice(0,200),event.coverImageUrl)},[event,lang])
  const notes = publicNotes(event?.notes)
  const publicUrl = event ? 'https://jetona.ru/events/'+encodeURIComponent(event.id)+'/' : ''
  const openShare = () => {if(event?.status==='active')setShareOpen(true)}
  const caption=event?[t(event.title),[eventDate(event,lang),event.time,event.city,event.venue].filter(Boolean).join(' · '),publicUrl+'?utm_source=instagram','#Jetuna'].join('\n'):''
  const shareToTarget = (target) => {
    const link=target.key==='facebook'?publicUrl:publicUrl+'?utm_source='+target.key
    window.open(target.href(link, `${t(event.title)} — ${eventDate(event,lang)}, ${event.time} · ${event.city}`), '_blank', 'noopener,noreferrer')
    setShareOpen(false)
  }
  useEffect(()=>{
    if(!shareOpen)return
    const close=e=>{if(e.key==='Escape')setShareOpen(false)}
    window.addEventListener('keydown',close)
    return()=>window.removeEventListener('keydown',close)
  },[shareOpen])
  useEffect(()=>{setShareOpen(false)},[id])

  const {hash}=useLocation()
  useEffect(()=>{
    if(loading||!event||hash!=='#event-access')return
    const frame=requestAnimationFrame(()=>{
      const panel=document.getElementById('event-access')
      panel?.focus({preventScroll:true})
      panel?.scrollIntoView({block:'center',behavior:'instant'})
    })
    return ()=>cancelAnimationFrame(frame)
  },[loading,event?.id,hash])
  const [floating,float]=useState(false)
  useEffect(()=>{
    const mobile=matchMedia('(max-width:760px)')
    const update=()=>{
      const bar=document.querySelector('.detail-actions')
      const target=(!paused&&document.getElementById('event-booking'))||document.getElementById('event-access')
      float(Boolean(mobile.matches&&bar?.querySelector('.ticket-jump')&&target&&bar.getBoundingClientRect().bottom<0&&target.getBoundingClientRect().top>innerHeight-100))
    }
    update()
    window.addEventListener('scroll',update,{passive:true})
    window.addEventListener('resize',update)
    return()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update)}
  },[loading,event,paused])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header variant="public" active="catalog" />
        <div className="flex-1 flex items-center justify-center px-5 py-20 text-center text-muted text-sm">
          <div>{t('Загрузка…')}<BackupSchedule loading slug={id}/></div>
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
            <div className="text-2xl font-bold text-ink-2 mb-3">{loadError ? t('Не удалось загрузить событие') : t('Событие не найдено')}</div>
            {loadError && <BackupSchedule slug={id}/>}
            {loadError && <button className="rsvp-secondary mb-4" onClick={()=>setAttempt(n=>n+1)}>{t('Повторить попытку')}</button>}
            <Link to="/catalog" className="text-teal-deep font-semibold">
              ← {t('Вернуться в каталог')}
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    )
  }

  return (
    <div className="jet-discovery premium-detail min-h-screen flex flex-col">
      <Header variant="public" active="catalog" />

      {floating&&!shareOpen&&<button type="button" className="j-floating" onClick={()=>document.querySelector('.detail-actions .ticket-jump')?.click()}>{document.querySelector('.detail-actions .ticket-jump')?.textContent}</button>}
      <section className="premium-detail-wrap">
        <nav className="premium-detail-breadcrumb" aria-label={t('Навигационная цепочка')}>
          <Link to="/">{t('Главная')}</Link><span aria-hidden="true">/</span><Link to="/catalog">{t('Афиша')}</Link><span aria-hidden="true">/</span><span>{t(event.category)}</span>
        </nav>
        <div className="premium-detail-hero">
          <div className="premium-detail-copy">
            <p className="premium-detail-category">{t(event.category)}{event.ageRating ? ' · '+event.ageRating : ''}</p>
            <h1>{t(event.title)}</h1>
            <div className="premium-detail-meta">
              <p><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg><span>{eventDate(event,lang)}{event.time ? ' · '+event.time : ''}</span></p>
              <p><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg><span>{[event.city, event.venue, event.address].filter(Boolean).join(' · ')}</span></p>
            </div>
            <EventCountdown event={event}/>
            <div className="detail-actions flex flex-wrap gap-2.5 sm:gap-3 shrink-0">
              {paused && <span role="status" style={{flexBasis:"100%",background:'#073f36',color:'#b8ffeb',borderRadius:12,padding:'12px 16px',fontWeight:600,lineHeight:1.3}}>{lang==='tg'?'Фурӯш муваққатан баста аст':'Продажи временно закрыты'}</span>}
              {concertCheckout ? <Link className="ticket-jump" to="/account/concert-ticket">{buyText}</Link> :
               (!paused||event.organizerId!==user?.id)&&event.status==='active'&&event.rawDate>=dateKey()&&(event.freeRegistrationEnabled||event.priceFrom>0)&&
               <button type="button" className="ticket-jump" style={{flex:"1 0 min(220px, 100%)",overflowWrap:"normal"}} onClick={()=>{
                const target=(!paused&&document.getElementById('event-booking'))||document.getElementById('event-access')
                target?.focus({preventScroll:true})
                target?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
               }}>
                <span>{event.freeRegistrationEnabled?(lang==='tg'?'Сабти ройгон':'Бесплатная регистрация'):(event.organizerId===user?.id ? t('Билеты') : !paused&&event.holdsEnabled ? (lang==='tg'?'Банд кардани ҷой':'Бронирование') : (lang==='tg'?'Рӯйхати интизорӣ':'Лист ожидания'))+' · '+(event.tiers?.length>1?t('от '):'')+event.priceFrom.toLocaleString('ru-RU')+' ₽'}</span>
                <span aria-hidden="true">↓</span>
               </button>}
              <FavoriteButton key={event.dbId+':'+(user?.id||'guest')} event={event} onMessage={setToast}/>
              <button
                type="button"
                onClick={openShare}
                disabled={event.status!=='active'}
                aria-label={t('Поделиться')}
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
          <div className="premium-detail-poster" aria-hidden="true">
            {event.coverImageUrl ? <><img src={event.coverImageUrl} onError={e=>recoverCover(e,event.id)} alt="" fetchPriority="high" decoding="async"/><BandSlide slug={event.id}/></> : <JetMark size={144}/>}
          </div>
        </div>
      </section>

      {/* CONTENT */}
      <div className="premium-detail-content max-w-[1440px] mx-auto w-full px-5 sm:px-12 py-8 sm:py-14 grid lg:grid-cols-[1.6fr_1fr] gap-8 sm:gap-12 items-start">
        {/* LEFT */}
        <div className="order-2 lg:order-1 min-w-0">
          {event.id==='bakhrom-kodir-kvartirnik-2027' && event.layout?.columns===0 && <p className="mb-4 font-bold">{t('Свободная рассадка')}</p>}
          <EventLineup event={event} dates={dates} paused={paused}/>
          {!event.freeRegistrationEnabled&&<div id={event.holdsEnabled&&event.organizerId!==user?.id?'event-booking':undefined} tabIndex={-1}><TicketHold key={event.dbId+user?.id} event={event} user={user}/></div>}
          <div className="text-lg sm:text-[22px] font-bold text-ink-2 mb-3 sm:mb-4">{t('О событии')}</div>
          <p className="text-sm sm:text-[15px] leading-[1.7] text-[#4A473F] mb-7 sm:mb-8">
            {t(event.description) || t('Организатор пока не добавил описание.')}
          </p>

          {notes.length > 0 && <>
          <div className="text-lg sm:text-[22px] font-bold text-ink-2 mb-3 sm:mb-4">{t('Что нужно знать')}</div>
          <div className="flex flex-col gap-2.5 sm:gap-3 mb-7 sm:mb-8">
            {notes.map((note) => (
              <div key={note} className="text-[13.5px] sm:text-sm leading-relaxed text-[#4A473F]">
                — {t(note)}
              </div>
            ))}
          </div>

          </>}
          {artists.map(a=><div key={a.slug} className="community-organizer-inline mb-4"><div><span className="text-xs text-muted">{t('Артист')}</span><h2 className="text-lg font-bold">{a.display_name}</h2></div><Link className="inline-action" to={'/artists/'+a.slug}>{t('Страница ↗')}</Link></div>)}
          {event.status==='active'&&event.rawDate>=dateKey()?<CalendarReminder key={event.id} event={event}/>:<Link to="/archive" className="inline-action">{t('К архиву событий ↗')}</Link>}
          {publicOrganizer && <div className="community-organizer-inline mb-8"><div><span className="text-xs text-muted">{t('Организатор')}</span><h2 className="text-lg font-bold">{publicOrganizer.display_name}</h2></div><Link className="inline-action" to={`/organizers/${publicOrganizer.organizer_id}`}>{t('Страница ↗')}</Link></div>}
          <div className="text-lg sm:text-[22px] font-bold text-ink-2 mb-3 sm:mb-4">{t('Место проведения')}</div>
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

        {concertCheckout ? <section id="event-access" className="rsvp-panel lg:sticky lg:top-6">
          <h2>{lang==='tg'?'Чиптаҳо':'Билеты'}</h2>
          <p>{lang==='tg'?'Пардохт тавассути СБП. Тасдиқи дастии пардохт.':'Перевод по СБП в приложении банка. Организатор проверяет поступление вручную.'}</p>
          <Link className="primary-action" to="/account/concert-ticket">{buyText}</Link>
        </section> : <FreeRegistration paused={paused} key={event.dbId + ':' + (user?.id || 'guest')} event={event}/>}
        {event.status==='active'&&event.rawDate>=dateKey()&&<EventPlan key={event.dbId+user?.id} id={event.dbId}/>}
        {event.status==='active'&&event.rawDate<dateKey()&&<Feedback key={event.dbId+user?.id} id={event.dbId} member={Boolean(user&&!user.is_anonymous)}/>}
        {user&&!user.is_anonymous&&user.id!==event.organizerId&&event.status==="active"&&<ReportEvent key={event.dbId+user.id} event={event.dbId}/>}
      </div>

      {/* SIMILAR */}
      {similar.length > 0 && (
        <div className="max-w-[1440px] mx-auto w-full px-5 sm:px-12 pb-10 sm:pb-16">
          <div className="text-xl sm:text-2xl font-bold text-ink-2 mb-5 sm:mb-6">{t('Похожие события')}</div>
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
                    {eventDate(e,lang)} · {e.city}
                  </div>
                  <span className="text-[13px] sm:text-sm font-bold text-ink-2">
                    {e.freeRegistrationEnabled ? t('Бесплатная регистрация') : t('Подробнее')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <Footer />

      {toast && (
        <div className="jet-event-toast fixed bottom-6 left-1/2 -translate-x-1/2 bg-ink text-cream text-[13px] font-medium px-4 py-2.5 rounded-[10px] shadow-[0_12px_28px_rgba(11,10,13,0.28)] z-50">
          {t(toast)}
        </div>
      )}

      {shareOpen && (
        <div
          className="jet-share-overlay fixed inset-0 bg-ink/60 flex items-center justify-center z-50 px-5"
          onClick={() => setShareOpen(false)}
        >
          <div role="dialog" aria-modal="true" aria-label={t('Поделиться афишей')} className="bg-white rounded-2xl p-6 max-w-[340px] w-full max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="text-base font-semibold text-ink-2 mb-4 text-center">{t('Поделиться афишей')}</div>
            <div className="flex flex-col gap-2">
              {typeof navigator.share==='function'&&<button className="secondary-action" onClick={()=>{navigator.share({title:t(event.title),text:eventDate(event,lang),url:publicUrl}).catch(()=>{});setShareOpen(false)}}>{t('Другие приложения')}</button>}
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
                onClick={async () => {
                  if (await copyLink(publicUrl)) setShareOpen(false)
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
                {t('Скопировать ссылку')}
              </button>
              <input aria-label={t('Ссылка на событие')} className="w-full min-w-0 rounded-lg border p-3 text-sm" readOnly value={publicUrl} onFocus={e => e.target.select()} />
              <details className="my-2">
                <summary className="cursor-pointer font-semibold">{t('Текст для Instagram')}</summary>
                <textarea className="w-full p-3 border rounded-xl my-2" rows={6} readOnly aria-label={t('Текст для Instagram')} value={caption} onFocus={e=>e.target.select()}/>
                <button className="secondary-action" onClick={async()=>{try{await navigator.clipboard.writeText(caption);setToast('Текст скопирован');setShareOpen(false)}catch{setToast('Выделите ссылку и скопируйте её вручную')}}}>{t('Копировать текст')}</button>
              </details>
              <PosterDownload key={event.id} event={event}/>
            </div>
            <button
              type="button"
              onClick={() => setShareOpen(false)}
              className="mt-4 w-full border border-border-2 rounded-[10px] py-2.5 text-sm font-semibold text-ink-2 hover:bg-[#F0EEE6] transition-colors"
            >
              {t('Отмена')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

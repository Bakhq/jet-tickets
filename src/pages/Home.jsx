import './PremiumPlus.css'
import {useLanguage} from '../lib/language.js'
import {listArtists,listArtistLinks} from '../lib/culture.js'
import BackupSchedule,{recoverCover} from '../components/BackupSchedule.jsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header.jsx'
import JetLogo from '../components/JetLogo.jsx'
import { Footer } from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import DiscoverySearch from '../components/DiscoverySearch.jsx'
import { listEvents } from '../lib/api.js'
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js'
import { CATEGORIES, INITIAL_CITIES, dateKey, catalogUrl } from '../lib/discovery.js'
import heroMobile from '../assets/editorial/hero-mobile.webp'
import { hero, EDITORIAL_CATEGORIES } from '../lib/editorial.js'

function EventStatus({loading,error,onRetry}) {
  if (loading) return <><BackupSchedule loading/><div className="event-skeletons" role="status" aria-label="Загружаем события">{[1,2,3].map(i=><div key={i}/>)}</div></>
  return <>{error&&<BackupSchedule/>}<div className="events-empty">
    <div><h3>{error ? 'Не удалось загрузить события' : 'Скоро здесь появятся события'}</h3>
    <p>{error ? 'Попробуйте ещё раз немного позже.' : 'А пока выберите интересующую категорию или расскажите о своём мероприятии.'}</p></div>
    {error ? (isSupabaseConfigured ? <button className="secondary-action" onClick={onRetry}>Повторить попытку</button> : <Link className="secondary-action" to="/catalog">Перейти в афишу</Link>) : <Link className="secondary-action" to="/organizer">Разместить мероприятие <span aria-hidden="true">↗</span></Link>}
  </div></>
}

export default function Home() {
  const {t,lang}=useLanguage()
  const [artists,setArtists]=useState([])
  useEffect(()=>{
    let live=true
    if(isSupabaseConfigured)Promise.all([listArtists(),listArtistLinks()]).then(([rows,links])=>{
      if(live)setArtists(rows.filter(a=>a.published).slice(0,6).map(a=>({...a,ids:links.filter(l=>l.artist_slug===a.slug).map(l=>l.event_id)})))
    }).catch(()=>{})
    return ()=>{live=false}
  },[])
  const [editorial,setEditorial]=useState(null)
  useEffect(()=>{
    if(!isSupabaseConfigured)return
    let active=true
    supabase.from('home_editorial').select('intro,featured').eq('id',true).maybeSingle()
      .then(({data})=>{if(active)setEditorial(data)}).catch(()=>{})
    return ()=>{active=false}
  },[])
  const [events,setEvents] = useState([])
  const [loading,setLoading] = useState(isSupabaseConfigured)
  const [error,setError] = useState(!isSupabaseConfigured)
  const [retry,setRetry] = useState(0)
  useEffect(()=>{
    if (!isSupabaseConfigured) return
    let active=true
    listEvents().then(data=>{if(active){setEvents(data.filter(e=>e.rawDate>=dateKey()));setError(false)}})
      .catch(()=>active&&setError(true)).finally(()=>active&&setLoading(false))
    return ()=>{active=false}
  },[retry])
  const cities = [...new Set([...INITIAL_CITIES,...events.map(e=>e.city)])]
  const categories=[...new Set([...CATEGORIES,...events.map(e=>e.category)])]
  const [lead,...visibleEvents]=[...events].sort((a,b)=>a.rawDate.localeCompare(b.rawDate)||(a.time||'').localeCompare(b.time||'')).slice(0,7)
  visibleEvents.sort((a,b)=>Number(b.dbId===editorial?.featured)-Number(a.dbId===editorial?.featured))
  const activeCategories=new Set(events.map(e=>e.category))
  return (
    <div className="jet-discovery premium-home min-h-screen">
      <Header variant="public"/>
      <main lang={lang}>
        <section className="hero-wrap">
          {loading?<div className="plus-loading" role="status" aria-label="Загружаем афишу"/>:lead?<Link className="plus-lead premium-featured-event premium-hero" to={'/events/'+lead.id}>
            <div className="hero-copy">
              <p className="hero-kicker"><span/>{t('Ближайшее событие')} · {lead.city}</p>
              <h1>{lead.title}</h1>
              <p className="plus-date">{lang==='tg'?new Date(lead.rawDate+'T12:00:00Z').toLocaleDateString('tg-TJ',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):lead.date}{lead.time?' · '+lead.time:''}</p>
              <p className="plus-venue">{lead.venue}</p>
              <div className="plus-action"><span className="hero-link">{t('Подробнее')} ↗</span>
                <strong>{lead.freeRegistrationEnabled?t('Бесплатная регистрация'):lead.priceFrom>0?(lead.tiers.length>1?(lang==='tg'?'аз ':'от '):'')+lead.priceFrom.toLocaleString('ru-RU')+' ₽':''}</strong>
              </div>
            </div>
            <div className="plus-cover"><img src={lead.coverImageUrl||hero} className="plus-poster" fetchPriority="high" onError={e=>recoverCover(e,lead.id)} alt=""/></div>
          </Link>:<div className="jet-hero premium-hero">
            <picture><source media="(max-width: 760px)" srcSet={heroMobile}/><img className="premium-hero-image" src={hero} alt="" fetchPriority="high" decoding="async" /></picture>
            <div className="hero-copy">
              <p className="hero-kicker"><span/> {t('События памирского сообщества')}</p>
              <h1>{t('Ближе к своим.')}<br/> <em>{t('Ближе к событиям.')}</em></h1>
              <p className="hero-desc">{editorial?.intro||t('Музыка, культура, встречи и спорт. Открывайте события памирского сообщества в России.')}</p>
              <Link to="/catalog" className="hero-link">{t('Смотреть афишу')} <span aria-hidden="true">↗</span></Link>
            </div>
          </div>}
          <DiscoverySearch cities={cities} categories={categories}/>
        </section>

        <div className="plus-shortcuts"><Link to="/catalog">{t('Вся афиша')} ↗</Link><Link to="/archive">{t('Архив событий')} ↗</Link></div>
        {(!lead||visibleEvents.length>0)&&<section className="discovery-section premium-events-section" aria-labelledby="events-title">
          <div className="section-heading">
            <div><h2 id="events-title">{t('Ещё события')}</h2></div>

          </div>
          {loading || error || !events.length
            ? <EventStatus loading={loading} error={error} onRetry={()=>{if(isSupabaseConfigured){setLoading(true);setRetry(v=>v+1)}}}/>
            : <div className={`editorial-grid premium-event-grid premium-count-${Math.min(visibleEvents.length,3)}`}>{visibleEvents.map(event=><EventCard key={event.id} event={event} featured={false}/>)}</div>}
        </section>}
        {artists.length>0&&<section className="discovery-section plus-artists">
          <div className="section-heading"><h2>{t('Наши артисты')}</h2><Link to="/artists">{t('Все артисты')} ↗</Link></div>
          <div className="plus-list">{artists.map(a=>{
            const concert=events.find(e=>a.ids.includes(e.dbId))
            return <Link key={a.slug} to={'/artists/'+a.slug}>
              {concert?.coverImageUrl?<img alt="" loading="lazy" src={concert.coverImageUrl}/>:<span>{a.display_name.slice(0,1)}</span>}
              <div><h3>{a.display_name}</h3>{concert&&<p>{concert.city} · {concert.date}</p>}</div><b aria-hidden="true">↗</b>
            </Link>
          })}</div>
        </section>}
        {events.length>0&&<section className="discovery-section category-section" aria-labelledby="category-title">
          <div className="section-heading"><div><h2 id="category-title">{t('По интересам')}</h2></div></div>
          <div className="editorial-grid category-grid premium-category-grid">
            {EDITORIAL_CATEGORIES.filter(c=>activeCategories.has(c.category)).map(c=><Link className="category-tile" key={c.category} to={catalogUrl({category:c.category})}>
              <img src={c.image} alt="" loading="lazy" decoding="async" fetchPriority="low"/><div><h3>{t(c.title)}</h3><span aria-hidden="true">↗</span></div>
            </Link>)}
          </div>
          <div className="category-pills">
            {[...activeCategories].filter(c=>!EDITORIAL_CATEGORIES.some(a=>a.category===c)).map(c=><Link key={c} to={catalogUrl({category:c})}>{t(c)}</Link>)}
            {events.some(e=>e.freeRegistrationEnabled)&&<Link to={catalogUrl({free:'1'})}>{t('Бесплатная регистрация')}</Link>}
          </div>
        </section>}

        <section className="discovery-section organizer-section">
          <div className="organizer-editorial">
            <div><h2>{t('Соберите своих людей.')}</h2><p>{t('Организуете концерт, культурный вечер или турнир? Разместите событие, чтобы о нём узнали.')}</p><Link className="primary-action" to="/organizer">{t('Организаторам')} <span aria-hidden="true">↗</span></Link></div>
            <div className="organizer-mark" aria-hidden="true"><JetLogo dark size={66} textClass="text-5xl" /></div>
          </div>
        </section>
      </main>
      <Footer/>
    </div>
  )
}

import BackupSchedule from '../components/BackupSchedule.jsx'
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
  const visibleEvents = [...events].sort((a,b)=>Number(b.dbId===editorial?.featured)-Number(a.dbId===editorial?.featured)).slice(0,6)
  return (
    <div className="jet-discovery premium-home min-h-screen">
      <Header variant="public"/>
      <main>
        <section className="hero-wrap">
          <div className="jet-hero premium-hero">
            <picture><source media="(max-width: 760px)" srcSet={heroMobile}/><img className="premium-hero-image" src={hero} alt="" fetchPriority="high" decoding="async" /></picture>
            <div className="hero-copy">
              <p className="hero-kicker"><span/> СОБЫТИЯ ПАМИРСКОГО СООБЩЕСТВА</p>
              <h1>Ближе к своим.<br/> <em>Ближе к событиям.</em></h1>
              <p className="hero-desc">{editorial?.intro||'Музыка, культура, встречи и спорт. Открывайте события памирского сообщества в России.'}</p>
              <Link to="/catalog" className="hero-link">Смотреть афишу <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <DiscoverySearch cities={cities} categories={categories}/>
        </section>

        <section className="discovery-section premium-events-section" aria-labelledby="events-title">
          <div className="section-heading">
            <div><h2 id="events-title">Ближайшие события</h2></div>
            <Link to="/catalog" className="inline-action">Вся афиша <span aria-hidden="true">↗</span></Link>
          </div>
          {loading || error || !events.length
            ? <EventStatus loading={loading} error={error} onRetry={()=>{if(isSupabaseConfigured){setLoading(true);setRetry(v=>v+1)}}}/>
            : <div className={`editorial-grid premium-event-grid premium-count-${Math.min(visibleEvents.length,3)}`}>{visibleEvents.map(event=><EventCard key={event.id} event={event} featured={visibleEvents.length===1}/>)}</div>}
        </section>

        <section className="discovery-section category-section" aria-labelledby="category-title">
          <div className="section-heading"><div><h2 id="category-title">По интересам</h2></div></div>
          <div className="editorial-grid category-grid premium-category-grid">
            {EDITORIAL_CATEGORIES.map(c=><Link className="category-tile" key={c.category} to={catalogUrl({category:c.category})}>
              <img src={c.image} alt="" loading="lazy" decoding="async" fetchPriority="low"/><div><h3>{c.title}</h3><span aria-hidden="true">↗</span></div>
            </Link>)}
          </div>
          <div className="category-pills">
            <Link to={catalogUrl({category:'Фестиваль'})}>Фестивали</Link>
            <Link to={catalogUrl({category:'Семейное событие'})}>Семейные события</Link>
            <Link to={catalogUrl({category:'Встреча сообщества'})}>Встречи сообщества</Link>
            <Link to={catalogUrl({date:'weekend'})}>На выходных</Link><Link to={catalogUrl({free:'1'})}>Бесплатная регистрация</Link>
          </div>
        </section>

        <section className="discovery-section organizer-section">
          <div className="organizer-editorial">
            <div><h2>Соберите своих людей.</h2><p>Организуете концерт, культурный вечер или турнир? Разместите событие на Jetūna, чтобы о нём узнали.</p><Link className="primary-action" to="/organizer">Организаторам <span aria-hidden="true">↗</span></Link></div>
            <div className="organizer-mark" aria-hidden="true"><JetLogo dark size={66} textClass="text-5xl" /></div>
          </div>
        </section>
      </main>
      <Footer/>
    </div>
  )
}

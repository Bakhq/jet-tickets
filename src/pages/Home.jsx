import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header.jsx'
import JetLogo from '../components/JetLogo.jsx'
import { Footer } from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import DiscoverySearch from '../components/DiscoverySearch.jsx'
import { listEvents } from '../lib/api.js'
import { isSupabaseConfigured } from '../lib/supabaseClient.js'
import { CATEGORIES, INITIAL_CITIES, dateKey, catalogUrl } from '../lib/discovery.js'
import { hero, EDITORIAL_CATEGORIES } from '../lib/editorial.js'

function EventStatus({loading,error,onRetry}) {
  if (loading) return <div className="event-skeletons" role="status" aria-label="Загружаем события">{[1,2,3].map(i=><div key={i}/>)}</div>
  return <div className="events-empty">
    <div><h3>{error ? 'Не удалось загрузить события' : 'Скоро здесь появятся события'}</h3>
    <p>{error ? 'Попробуйте ещё раз немного позже.' : 'А пока выберите интересующую категорию или расскажите о своём мероприятии.'}</p></div>
    {error ? (isSupabaseConfigured ? <button className="secondary-action" onClick={onRetry}>Повторить попытку</button> : <Link className="secondary-action" to="/catalog">Перейти в афишу</Link>) : <Link className="secondary-action" to="/organizer">Разместить мероприятие <span aria-hidden="true">↗</span></Link>}
  </div>
}

export default function Home() {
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
  return (
    <div className="jet-discovery min-h-screen">
      <Header variant="public"/>
      <main>
        <section className="hero-wrap">
          <div className="jet-hero" style={{backgroundImage:`linear-gradient(90deg, rgba(11,10,13,.90) 0%, rgba(11,10,13,.62) 46%, rgba(11,10,13,.06) 80%), url("${hero}")`}}>
            <div className="hero-copy">
              <p className="hero-kicker"><span/> СОБЫТИЯ ПАМИРСКОГО СООБЩЕСТВА</p>
              <h1>Ближе к своим.<br/> <em>Ближе к событиям.</em></h1>
              <p className="hero-desc">Музыка, культура, встречи и спорт. Находите события памирского сообщества в России — и проводите время вместе.</p>
              <Link to="/catalog" className="hero-link">Смотреть афишу <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <DiscoverySearch cities={cities} categories={categories}/>
        </section>

        <section className="discovery-section" aria-labelledby="events-title">
          <div className="section-heading">
            <div><h2 id="events-title">Ближайшие события</h2><p>Откройте для себя события в своём городе.</p></div>
            <Link to="/catalog" className="inline-action">Вся афиша <span aria-hidden="true">↗</span></Link>
          </div>
          {loading || error || !events.length
            ? <EventStatus loading={loading} error={error} onRetry={()=>{if(isSupabaseConfigured){setLoading(true);setRetry(v=>v+1)}}}/>
            : <div className="editorial-grid">{[...events].sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)).slice(0,6).map(event=><EventCard key={event.id} event={event}/>)}</div>}
        </section>

        <section className="discovery-section category-section" aria-labelledby="category-title">
          <div className="section-heading"><div><h2 id="category-title">По интересам</h2></div></div>
          {events.length ? <div className="editorial-grid category-shortcuts">
              {EDITORIAL_CATEGORIES.map(c=><Link className="category-shortcut" key={c.category} to={catalogUrl({category:c.category})}><h3>{c.title}</h3><span aria-hidden="true">↗</span></Link>)}
            </div> : <div className="editorial-grid category-grid">
              {EDITORIAL_CATEGORIES.map(c=><Link className="category-tile" key={c.category} to={catalogUrl({category:c.category})}>
                <img src={c.image} alt="" loading="lazy"/><div><h3>{c.title}</h3><span aria-hidden="true">↗</span></div>
              </Link>)}
            </div>}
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
            <div className="organizer-mark" aria-hidden="true"><JetLogo dark size={66} textClass="text-5xl" /><small>ВРЕМЯ ВСТРЕЧАТЬСЯ</small></div>
          </div>
        </section>
      </main>
      <Footer/>
    </div>
  )
}

import {useConcertSale} from '../lib/useConcertSale.js'
import BandSlide from '../components/BandSlide.jsx'
import './PremiumPlus.css'
import {useLanguage,eventDate} from '../lib/language.js'
import {listArtists,listArtistLinks} from '../lib/culture.js'
import BackupSchedule,{recoverCover} from '../components/BackupSchedule.jsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header.jsx'
import JetLogo from '../components/JetLogo.jsx'
import { Footer } from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import DiscoverySearch from '../components/DiscoverySearch.jsx'
import { useUpcomingEvents } from '../lib/useUpcomingEvents.js'
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js'
import { CATEGORIES, INITIAL_CITIES, dateFilter, catalogUrl } from '../lib/discovery.js'
import heroMobile from '../assets/editorial/hero-mobile.webp'
import { hero, EDITORIAL_CATEGORIES } from '../lib/editorial.js'

function ScheduleStatus({loading,retry}) {
  const {t}=useLanguage()
  return <div className="plus-status">
    <BackupSchedule loading={loading}>
      <div className="plus-loading" role="status">
        <JetLogo dark size={48} textClass="text-3xl"/>
        <p>{t(loading?'Загружаем события':'Не удалось загрузить события')}</p>
        {loading && <span className="plus-progress" aria-hidden="true"/>}
      </div>
    </BackupSchedule>
    {!loading && isSupabaseConfigured && <button className="secondary-action" onClick={retry}>{t('Повторить попытку')}</button>}
  </div>
}

export default function Home() {
  const {t,lang}=useLanguage()
  const {events,loading,error,retry}=useUpcomingEvents()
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
  const cities = [...new Set([...INITIAL_CITIES,...events.map(e=>e.city)])]
  const categories=[...new Set([...CATEGORIES,...events.map(e=>e.category)])]
  const lineup=[...events].sort((a,b)=>a.rawDate.localeCompare(b.rawDate)||(a.time||'').localeCompare(b.time||'')).slice(0,7)
  const [slide,select]=useState(0)
  const [paused,pause]=useState(()=>typeof window!=='undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const respectMotion=()=>{if(motion.matches)pause(true)}
    motion?.addEventListener?.('change',respectMotion)
    return ()=>motion?.removeEventListener?.('change',respectMotion)
  },[])
  const index=slide%Math.max(1,lineup.length)
  const lead=lineup[index]
  const salesOpen=useConcertSale(lead?.id)
  const quickDates=['today','weekend'].map(date=>{
    const matches=dateFilter(date)
    return {date,count:events.filter(e=>matches(e.rawDate)).length}
  }).filter(item=>item.count)
  const waiting=lead?.id==='bakhrom-kodir-kvartirnik-2027'&&!salesOpen&&!lead.freeRegistrationEnabled&&lead.priceFrom>0
  const visibleEvents=lineup.filter(e=>e!==lead)
  const step=dir=>{pause(true);select((index+dir+lineup.length)%lineup.length)}
  useEffect(()=>{
    if(paused||lineup.length<2)return
    const timer=setInterval(()=>{
      if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return
      const hero=document.querySelector('.plus-lead')
      if(hero&&!hero.matches(':hover,:focus')&&!document.querySelector('.j-pager:focus-within')&&hero.getBoundingClientRect().top>=0)select(i=>(i+1)%lineup.length)
    },10000)
    return ()=>clearInterval(timer)
  },[paused,lineup.length])
  visibleEvents.sort((a,b)=>Number(b.dbId===editorial?.featured)-Number(a.dbId===editorial?.featured))
  const activeCategories=new Set(events.map(e=>e.category))
  return (
    <div className="jet-discovery premium-home min-h-screen">
      <Header variant="public"/>
      <main lang={lang}>
        <section className="hero-wrap">
          {loading||error?<ScheduleStatus loading={loading} retry={retry}/>:lead?<><Link key={lead.id}
            onTouchStart={e=>{const p=e.touches[0];e.currentTarget.dataset.start=p.clientX+','+p.clientY}}
            onTouchEnd={e=>{
              if(lineup.length<2||e.touches.length)return
              const [x,y]=(e.currentTarget.dataset.start||'').split(',').map(Number)
              const point=e.changedTouches[0], dx=point.clientX-x
              if(Math.abs(dx)>65&&Math.abs(dx)>2*Math.abs(point.clientY-y)){e.preventDefault();step(dx<0?1:-1)}
            }}
            className="plus-lead premium-featured-event premium-hero" to={'/events/'+lead.id}>
            <div className="hero-copy">
              <p className="hero-kicker"><span/>{index===0?t('Ближайшее событие'):t('Афиша событий')} · {lead.city}</p>
              <h1>{t(lead.title)}</h1>
              <div className="lead-when">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18M7 15h4"/></svg>
                <div><p className="plus-date">{eventDate(lead,lang)}{lead.time?' · '+lead.time:''}</p>
              <p className="plus-venue">{lead.venue}</p></div>
              </div>
              <div className="plus-action"><span className="hero-link">{t('Подробнее')} <span aria-hidden="true">→</span></span>
                <div className="flex flex-col"><strong>{lead.freeRegistrationEnabled?t('Бесплатная регистрация'):lead.priceFrom>0?(lead.tiers.length>1?(lang==='tg'?'аз ':'от '):'')+lead.priceFrom.toLocaleString('ru-RU')+' ₽':''}</strong>
                  {!lead.freeRegistrationEnabled && lead.priceFrom>0 && <span className="text-sm text-white">{salesOpen&&lead.priceFrom===2000?(lang==='tg'?'Харидани чипта':'Купить билет'):(lang==='tg'?'Фурӯш муваққатан баста аст':'Продажи временно закрыты')}</span>}
                </div>
              </div>
            </div>
            <div className="plus-cover"><span aria-hidden="true" className="j-glow" style={{backgroundImage:'url('+JSON.stringify(lead.coverImageUrl||hero)+')'}}/><img src={lead.coverImageUrl||hero} className="plus-poster" fetchPriority="high" onError={e=>recoverCover(e,lead.id)} alt=""/><BandSlide slug={lead.id}/></div>
          </Link>
          {lineup.length>1&&<div className="j-pager">
            <button aria-label={lang==='tg'?'Қаблӣ':'Предыдущее событие'} onClick={()=>step(-1)}>←</button>
            <span>{index+1} / {lineup.length}</span>
            <button aria-label={lang==='tg'?'Баъдӣ':'Следующее событие'} onClick={()=>step(1)}>→</button>
            <button className="j-auto" aria-label={paused?(lang==='tg'?'Идома':'Продолжить показ'):(lang==='tg'?'Таваққуф':'Остановить показ')} onClick={()=>pause(!paused)}>{paused?'▷':'Ⅱ'}</button>
          </div>}</>:<div className="jet-hero premium-hero">
            <picture><source media="(max-width: 760px)" srcSet={heroMobile}/><img className="premium-hero-image" src={hero} alt="" fetchPriority="high" decoding="async" /></picture>
            <div className="hero-copy">
              <p className="hero-kicker"><span/> {t('Афиша концертов и встреч')}</p>
              <h1>{t('Ближе к своим.')}<br/> <em>{t('Ближе к событиям.')}</em></h1>
              <p className="hero-desc">{editorial?.intro||t('Музыка, культура, встречи и спорт. Открывайте события в России.')}</p>
              <Link to="/catalog" className="hero-link">{t('Смотреть афишу')} <span aria-hidden="true">↗</span></Link>
            </div>
          </div>}
          <DiscoverySearch cities={cities} categories={categories}/>
        </section>

        {!loading&&!error&&(waiting||quickDates.length>0)&&<div className="category-pills my-4">
          {waiting&&<Link to={'/events/'+lead.id+'#event-access'}>{lang==='tg'?'Рӯйхати интизорӣ':'Лист ожидания'} · {t(lead.title)} ↗</Link>}
          {quickDates.map(({date,count})=><Link key={date} to={catalogUrl({date})}>{t(date==='today'?'Сегодня':'Эти выходные')} · {count}</Link>)}
        </div>}
        <div className="plus-shortcuts">
          <Link to="/catalog">{t('Вся афиша')} <span aria-hidden="true">↗</span></Link>
          <Link to="/calendar">{t('Календарь')} <span aria-hidden="true">↗</span></Link>
          <Link to="/archive">{t('Архив событий')} <span aria-hidden="true">↗</span></Link>
        </div>
        {!loading&&!error&&(!lead||visibleEvents.length>0)&&<section className="discovery-section premium-events-section" aria-labelledby="events-title">
          <div className="section-heading">
            <div><h2 id="events-title">{t('Ещё события')}</h2></div>

          </div>
          {!events.length
            ? <div className="events-empty"><h3>{t('Скоро здесь появятся события')}</h3>
                <Link className="secondary-action" to="/organizer">{t('Разместить событие')} ↗</Link></div>
            : <div className={`editorial-grid premium-event-grid premium-count-${Math.min(visibleEvents.length,3)}`}>{visibleEvents.map(event=><EventCard key={event.id} event={event} featured={false}/>)}</div>}
        </section>}
        {artists.length>0&&<section className="discovery-section plus-artists">
          <div className="section-heading"><h2>{t('Наши артисты')}</h2><Link to="/artists">{t('Все артисты')} ↗</Link></div>
          <div className="plus-list">{artists.map(a=>{
            const concert=events.find(e=>a.ids.includes(e.dbId))
            return <Link key={a.slug} to={'/artists/'+a.slug}>
              {concert?.coverImageUrl?<img alt="" loading="lazy" onError={e=>recoverCover(e,concert.id)} src={concert.coverImageUrl}/>:<span>{a.display_name.slice(0,1)}</span>}
              <div><h3>{a.display_name}</h3>{concert&&<p>{concert.city} · {eventDate(concert,lang)}</p>}</div><b aria-hidden="true">↗</b>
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
            <div><h2>{t('Соберите своих людей.')}</h2><p>{t('Организуете концерт, культурный вечер или турнир? Разместите событие, чтобы о нём узнали.')}</p><Link className="primary-action" to="/organizer">{t('Разместить мероприятие')} <span aria-hidden="true">↗</span></Link><Link className="block mt-4 underline font-semibold" to="/why">{lang==='tg'?'Чаро Jetūna?':'Почему Jetūna?'} ↗</Link></div>
            <div className="organizer-mark"  aria-hidden="true"><JetLogo dark size={66} textClass="text-5xl" /></div>
          </div>
        </section>
      </main>
      <Footer/>
    </div>
  )
}

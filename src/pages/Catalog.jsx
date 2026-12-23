import BackupSchedule from '../components/BackupSchedule.jsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import { listEvents } from '../lib/api.js'
import { isSupabaseConfigured } from '../lib/supabaseClient.js'
import { CATEGORIES, CATEGORY_LABELS, DATE_OPTIONS, INITIAL_CITIES, dateKey, matchesDate } from '../lib/discovery.js'
import {CITY_PAGES,searchFor,artistIndex} from '../lib/discovery.js'
import {listArtists,listArtistLinks} from '../lib/culture.js'
import {useDiscoveryPicks} from '../lib/useDiscoveryPicks.js'
import {setSeo} from '../lib/seo.js'
import './Discovery.css'

export default function Catalog({region}) {
  const [attempt,setAttempt]=useState(0)
  const navigate=useNavigate()
  const [personal,setPersonal]=useState(false)
  const [{artists,links},setDirectory]=useState({artists:[],links:[]})
  useEffect(()=>{
    if(!isSupabaseConfigured)return
    let active=true
    Promise.all([listArtists(),listArtistLinks()]).then(([artists,links])=>{
      if(active)setDirectory({artists,links})
    }).catch(()=>{}) // A directory outage must leave event search available.
    return ()=>{active=false}
  },[attempt])
  const index=useMemo(()=>artistIndex(artists,links),[artists,links])
  const [params,setParams]=useSearchParams()
  const [events,setEvents]=useState([])
  const [loading,setLoading]=useState(isSupabaseConfigured)
  const [error,setError]=useState(!isSupabaseConfigured)

  useEffect(()=>{
    if(!isSupabaseConfigured)return
    let active=true
    listEvents().then(data=>{if(active){setEvents(data.filter(e=>e.rawDate>=dateKey()));setError(false)}})
      .catch(()=>active&&setError(true)).finally(()=>active&&setLoading(false))
    return ()=>{active=false}
  },[attempt])
  const city=region?.city||params.get('city')||'', category=params.get('category')||'', date=params.get('date')||'', query=params.get('q')||'', free=params.get('free')==='1'
  const change=(key,value)=>setParams(old=>{const next=new URLSearchParams(old);if(value)next.set(key,value);else next.delete(key);return next},{replace:true})
  const reset=()=>navigate('/catalog')
  const cityTarget=value=>{
    const route=CITY_PAGES.find(c=>c.city===value)
    const next=new URLSearchParams(params)
    next.delete('city')
    if(!route&&value)next.set('city',value)
    return {pathname:route?.path||'/catalog',search:next.toString()}
  }
  useEffect(()=>{
    if(region)setSeo(region.path,region.title+' — Jetūna',region.description,events.find(e=>e.city===region.city&&e.coverImageUrl)?.coverImageUrl)
  },[region,events])
  const cities=[...new Set([...INITIAL_CITIES,...events.map(e=>e.city),...(city?[city]:[])])]
  const categories=[...new Set([...CATEGORIES,...events.map(e=>e.category),...(category?[category]:[])])]
  const filtered=useMemo(()=>{
    const matches=searchFor(query)
    const list=events.filter(e=>(!city||e.city===city)&&(!category||e.category===category)&&(!free||e.freeRegistrationEnabled)&&matchesDate(e.rawDate,date)&&matches(e.title,e.city,e.venue,e.category,CATEGORY_LABELS[e.category],e.description,e.id,...(index.get(e.dbId)||[])))
    return list.sort((a,b)=>(a.rawDate||'').localeCompare(b.rawDate||'') || (a.time||'').localeCompare(b.time||''))
  },[events,city,category,date,query,free,index])
  const picks=useDiscoveryPicks(events,artists,links,filtered)
  const rank=new Map(picks.map((id,i)=>[id,i]))
  const ordered=personal?[...filtered].sort((a,b)=>(rank.get(a.dbId)??picks.length)-(rank.get(b.dbId)??picks.length)):filtered
  return <div className="jet-discovery premium-catalog min-h-screen flex flex-col">
    <Header active="catalog"/>
    <main className="discovery-section catalog-main flex-1">
      <Link to="/" className="breadcrumb">Главная <span aria-hidden="true">/</span></Link>
      <div className="section-heading"><div><h1>{region?.title||'Афиша событий'}</h1><p>Музыка, культура, встречи и спорт.</p></div><span className="catalog-count" role="status" aria-live="polite">{!error&&!loading?`Найдено: ${filtered.length}`:''}</span></div>
      <div className="catalog-filters">
        <label><span>Поиск</span><input aria-label="Поиск по названию" placeholder="Событие или артист" value={query} onChange={e=>change('q',e.target.value)}/></label>
        <label><span>Город</span><select value={city} onChange={e=>navigate(cityTarget(e.target.value))}><option value="">Все города</option>{cities.map(c=><option key={c}>{c}</option>)}</select></label>
        <label><span>Категория</span><select value={category} onChange={e=>change('category',e.target.value)}><option value="">Все категории</option>{categories.map(c=><option key={c} value={c}>{CATEGORY_LABELS[c]||c}</option>)}</select></label>
        <label><span>Дата</span><select value={date} onChange={e=>change('date',e.target.value)}>{DATE_OPTIONS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label><span>Участие</span><select value={free?'1':''} onChange={e=>change('free',e.target.value)}><option value="">Все события</option><option value="1">Бесплатная регистрация</option></select></label>
      </div>
      <nav className="city-pills" aria-label="Афиша по городам">
        {CITY_PAGES.map(c=><Link className="discovery-pill" key={c.path} to={cityTarget(c.city)} aria-current={region===c?'page':undefined}>{c.city}</Link>)}
        {picks.length>0&&filtered.length>1&&<button className="discovery-pill" aria-pressed={personal} onClick={()=>setPersonal(v=>!v)}>Сначала для меня · {picks.length}</button>}
      </nav>
      {(city||category||query||date||free)&&<button className="reset-filters" onClick={reset}>Сбросить фильтры ×</button>}
      {(loading||error)&&<BackupSchedule loading={loading} city={city} category={category} date={date} query={query} free={free}/>}
      {loading?<div className="event-skeletons" role="status" aria-label="Загружаем события">{[1,2,3].map(i=><div key={i}/>)}</div>
        :error?<div className="events-empty"><div><h3>Не удалось загрузить события</h3><p>Попробуйте ещё раз немного позже.</p></div>{isSupabaseConfigured && <button className="secondary-action" onClick={()=>{setLoading(true);setAttempt(v=>v+1)}}>Повторить попытку</button>}</div>
        :filtered.length?<div className={`editorial-grid catalog-grid premium-event-grid premium-count-${Math.min(filtered.length,3)}`}>{ordered.map(event=><EventCard key={event.id} event={event} featured={filtered.length===1}/>)}</div>
        :<div className="events-empty"><div><h3>Нет подходящих событий</h3><p>Измените фильтры или загляните позже.</p></div><button className="secondary-action" onClick={reset}>Все события</button></div>}
    </main>
    <Footer/>
  </div>
}

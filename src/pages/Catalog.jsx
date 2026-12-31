import {Schedule,ProgramTools} from '../components/Program.jsx'
import {useLanguage,tajikLabel} from '../lib/language.js'
import BackupSchedule from '../components/BackupSchedule.jsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import { useUpcomingEvents } from '../lib/useUpcomingEvents.js'
import { isSupabaseConfigured } from '../lib/supabaseClient.js'
import { CATEGORIES, CATEGORY_LABELS, DATE_OPTIONS, INITIAL_CITIES, dateFilter } from '../lib/discovery.js'
import {CITY_PAGES,searchFor,artistIndex} from '../lib/discovery.js'
import {listArtists,listArtistLinks} from '../lib/culture.js'
import {useDiscoveryPicks} from '../lib/useDiscoveryPicks.js'
import {setSeo} from '../lib/seo.js'
import './Discovery.css'

export default function Catalog({region}) {
  const {t,lang}=useLanguage()
  const {events,loading,error,attempt,retry}=useUpcomingEvents()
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
  const city=region?.city||params.get('city')||'', category=params.get('category')||'', date=params.get('date')||'', query=params.get('q')||'', free=params.get('free')==='1'
  const change=(key,value)=>setParams(old=>{const next=new URLSearchParams(old);if(value)next.set(key,value);else next.delete(key);return next},{replace:true})
  const [expanded,expand]=useState(false)
  const limits=[1000,2000,3000,5000]
  const budget=limits.find(v=>String(v)===params.get('max'))
  const activeFilters=[city,category,date,free,budget].filter(Boolean).length
  const reset=()=>{setPersonal(false);expand(false);navigate(schedule?'/catalog?view=schedule':'/catalog')}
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
  const schedule=params.get('view')==='schedule'
  const available=useMemo(()=>{
    const matches=searchFor(query)
    const list=events.filter(e=>(!city||e.city===city)&&(!category||e.category===category)&&(!free||e.freeRegistrationEnabled)&&(!budget||e.freeRegistrationEnabled||(e.priceFrom>0&&e.priceFrom<=budget))&&matches(e.title,tajikLabel(e.title),tajikLabel(e.description),e.city,e.venue,e.category,CATEGORY_LABELS[e.category],tajikLabel(e.category),tajikLabel(CATEGORY_LABELS[e.category]),e.description,e.id,...(index.get(e.dbId)||[])))
    return list.sort((a,b)=>(a.rawDate||'').localeCompare(b.rawDate||'') || (a.time||'').localeCompare(b.time||''))
  },[events,city,category,query,free,index,budget])
  const filtered=useMemo(()=>{
    if(!date)return available
    const matches=dateFilter(date)
    return available.filter(e=>matches(e.rawDate))
  },[available,date])
  const picks=useDiscoveryPicks(events,artists,links,filtered)
  const rank=new Map(picks.map((id,i)=>[id,i]))
  const ordered=personal?[...filtered].sort((a,b)=>(rank.get(a.dbId)??picks.length)-(rank.get(b.dbId)??picks.length)):filtered
  return <div className="jet-discovery premium-catalog min-h-screen flex flex-col">
    <Header active="catalog"/>
    <main lang={lang} className="discovery-section catalog-main flex-1">
      <Link to="/" className="breadcrumb">{t('Главная')} <span aria-hidden="true">/</span></Link>
      <div className="section-heading"><div><h1>{t(region?.title||'Афиша событий')}</h1><p>{t('Музыка, культура, встречи и спорт.')}</p></div><span className="catalog-count" role="status" aria-live="polite">{!error&&!loading?`${t('Найдено')}: ${filtered.length}`:''}</span></div>
      <div className="catalog-tools">
       <div className="catalog-search">
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" enterKeyHint="search" aria-label={t('Поиск по названию')} placeholder={t('Событие или артист')} value={query} onChange={e=>change('q',e.target.value)}/>
        <button className="filter-toggle" aria-expanded={expanded} aria-controls="catalog-options" onClick={()=>expand(!expanded)}>
         <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 7h5m5 0h10M2 17h11m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>
         {t('Фильтры')} {activeFilters||''}
        </button>
       </div>
       <div id="catalog-options" className={'catalog-filters'+(expanded?' is-open':'')}>
        <label><span>{t('Город')}</span><select value={city} onChange={e=>navigate(cityTarget(e.target.value))}><option value="">{t('Все города')}</option>{cities.map(c=><option key={c}>{c}</option>)}</select></label>
        <label><span>{t('Категория')}</span><select value={category} onChange={e=>change('category',e.target.value)}><option value="">{t('Все категории')}</option>{categories.map(c=><option key={c} value={c}>{t(CATEGORY_LABELS[c]||c)}</option>)}</select></label>
        <label><span>{t('Дата')}</span><select value={date} onChange={e=>change('date',e.target.value)}>{date.includes('-')&&<option value={date}>{date}</option>}{DATE_OPTIONS.map(([v,l])=><option key={v} value={v}>{t(l)}</option>)}</select></label>
        <label><span>{t('Участие')}</span><select value={free?'1':''} onChange={e=>change('free',e.target.value)}><option value="">{t('Все события')}</option><option value="1">{t('Бесплатная регистрация')}</option></select></label>
        <label><span>{lang==='tg'?'Нарх':'Цена'}</span><select value={budget||''} onChange={e=>change('max',e.target.value)}>
          <option value="">{lang==='tg'?'Ҳар нарх':'Любая цена'}</option>
          {limits.map(v=><option key={v} value={v}>{lang==='tg'?'То':'До'} {v.toLocaleString('ru-RU')} ₽</option>)}
        </select></label>
       </div>
      </div>
      <nav className="city-pills" aria-label={t('Афиша по городам')}>
        <Link className="discovery-pill" to="/community">{lang==='tg'?'Баргузоркунандагон':'Организаторы'} ↗</Link>
        <Link className="discovery-pill" to="/venues">{lang==='tg'?'Маконҳо':'Площадки'} ↗</Link>
        {CITY_PAGES.map(c=><Link className="discovery-pill" key={c.path} to={cityTarget(c.city)} aria-current={region===c?'page':undefined}>{c.city}</Link>)}
        {!schedule&&picks.length>0&&filtered.length>1&&<button className="discovery-pill" aria-pressed={personal} onClick={()=>setPersonal(v=>!v)}>{t('Сначала для меня')} · {picks.length}</button>}
      </nav>
      {!loading&&!error&&<ProgramTools events={available} date={date} schedule={schedule} change={change} lang={lang}/>}
      {budget&&<button className="budget-chip" onClick={()=>change('max','')} aria-label={lang==='tg'?'Ҳадди нархро нест кунед':'Убрать ограничение цены'}>{lang==='tg'?'То':'До'} {budget.toLocaleString('ru-RU')} ₽ ×</button>}
      {(activeFilters>0||query)&&<button className="reset-filters" onClick={reset}>{t('Сбросить фильтры')} ×</button>}
      {!budget&&(loading||error)&&<BackupSchedule loading={loading} city={city} category={category} date={date} query={query} free={free}/>}
      {loading?<div className="event-skeletons" role="status" aria-label={t('Загружаем события')}>{[1,2,3].map(i=><div key={i}/>)}</div>
        :error?<div className="events-empty"><div><h3>{t('Не удалось загрузить события')}</h3><p>{t('Попробуйте ещё раз немного позже.')}</p></div>{isSupabaseConfigured && <button className="secondary-action" onClick={retry}>{t('Повторить попытку')}</button>}</div>
        :filtered.length&&schedule?<Schedule events={filtered} lang={lang} t={t}/>:filtered.length?<div className={`editorial-grid catalog-grid premium-event-grid premium-count-${Math.min(filtered.length,3)}`}>{ordered.map(event=><EventCard key={event.id} event={event} featured={filtered.length===1}/>)}</div>
        :<div className="events-empty"><div><h3>{t('Нет подходящих событий')}</h3><p>{free && !events.some(e=>e.freeRegistrationEnabled)
          ? (lang==='tg'?'Ҳоло сабти ройгон кушода нест. Ҳамаи чорабиниҳоро бинед.':'Бесплатная регистрация пока нигде не открыта. Посмотрите полную афишу.')
          : t('Измените фильтры или загляните позже.')}</p></div><button className="secondary-action" onClick={reset}>{t('Все события')}</button></div>}
    </main>
    <Footer/>
  </div>
}

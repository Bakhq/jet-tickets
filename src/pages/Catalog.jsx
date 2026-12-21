import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import { listEvents } from '../lib/api.js'
import { isSupabaseConfigured } from '../lib/supabaseClient.js'
import { CATEGORIES, CATEGORY_LABELS, DATE_OPTIONS, INITIAL_CITIES, dateKey, matchesDate } from '../lib/discovery.js'
export default function Catalog() {
  const [params,setParams]=useSearchParams()
  const [events,setEvents]=useState([])
  const [loading,setLoading]=useState(isSupabaseConfigured)
  const [error,setError]=useState(!isSupabaseConfigured)
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    if(!isSupabaseConfigured)return
    let active=true
    listEvents().then(data=>{if(active){setEvents(data.filter(e=>e.rawDate>=dateKey()));setError(false)}})
      .catch(()=>active&&setError(true)).finally(()=>active&&setLoading(false))
    return ()=>{active=false}
  },[attempt])
  const city=params.get('city')||'', category=params.get('category')||'', date=params.get('date')||'', query=params.get('q')||'', free=params.get('free')==='1'
  const change=(key,value)=>setParams(old=>{const next=new URLSearchParams(old);if(value)next.set(key,value);else next.delete(key);return next},{replace:true})
  const cities=[...new Set([...INITIAL_CITIES,...events.map(e=>e.city),...(city?[city]:[])])]
  const categories=[...new Set([...CATEGORIES,...events.map(e=>e.category),...(category?[category]:[])])]
  const filtered=useMemo(()=>{
    const list=events.filter(e=>(!city||e.city===city)&&(!category||e.category===category)&&(!free||e.freeRegistrationEnabled)&&matchesDate(e.rawDate,date)&&(!query.trim()||[e.title,e.city,e.venue,e.category,e.description].some(v=>v?.toLowerCase().includes(query.trim().toLowerCase()))))
    return list.sort((a,b)=>(a.rawDate||'').localeCompare(b.rawDate||'') || (a.time||'').localeCompare(b.time||''))
  },[events,city,category,date,query,free])
  return <div className="jet-discovery premium-catalog min-h-screen flex flex-col">
    <Header active="catalog"/>
    <main className="discovery-section catalog-main flex-1">
      <Link to="/" className="breadcrumb">Главная <span aria-hidden="true">/</span></Link>
      <div className="section-heading"><div><h1>Афиша событий</h1><p>Музыка, культура, встречи и спорт.</p></div><span className="catalog-count" role="status" aria-live="polite">{!error&&!loading?`Найдено: ${filtered.length}`:''}</span></div>
      <div className="catalog-filters">
        <label><span>Поиск</span><input aria-label="Поиск по названию" placeholder="Название события" value={query} onChange={e=>change('q',e.target.value)}/></label>
        <label><span>Город</span><select value={city} onChange={e=>change('city',e.target.value)}><option value="">Все города</option>{cities.map(c=><option key={c}>{c}</option>)}</select></label>
        <label><span>Категория</span><select value={category} onChange={e=>change('category',e.target.value)}><option value="">Все категории</option>{categories.map(c=><option key={c} value={c}>{CATEGORY_LABELS[c]||c}</option>)}</select></label>
        <label><span>Дата</span><select value={date} onChange={e=>change('date',e.target.value)}>{DATE_OPTIONS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label><span>Участие</span><select value={free?'1':''} onChange={e=>change('free',e.target.value)}><option value="">Все события</option><option value="1">Бесплатная регистрация</option></select></label>
      </div>
      {(city||category||query||date||free)&&<button className="reset-filters" onClick={()=>setParams({})}>Сбросить фильтры ×</button>}
      {loading?<div className="event-skeletons" role="status" aria-label="Загружаем события">{[1,2,3].map(i=><div key={i}/>)}</div>
        :error?<div className="events-empty"><div><h3>Не удалось загрузить события</h3><p>Попробуйте ещё раз немного позже.</p></div>{isSupabaseConfigured && <button className="secondary-action" onClick={()=>{setLoading(true);setAttempt(v=>v+1)}}>Повторить попытку</button>}</div>
        :filtered.length?<div className={`editorial-grid catalog-grid premium-event-grid premium-count-${Math.min(filtered.length,3)}`}>{filtered.map(event=><EventCard key={event.id} event={event} featured={filtered.length===1}/>)}</div>
        :<div className="events-empty"><div><h3>Нет подходящих событий</h3><p>Измените фильтры или загляните позже.</p></div><button className="secondary-action" onClick={()=>setParams({})}>Все события</button></div>}
    </main>
    <Footer/>
  </div>
}

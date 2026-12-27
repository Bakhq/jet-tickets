import { useLanguage, eventDate, tajikMonth } from '../lib/language.js'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import {listEvents} from '../lib/api.js'
import {dateKey} from '../lib/discovery.js'
import {monthLabel,monthDays,shiftMonth,downloadEventIcs} from '../lib/calendar.js'
export default function Calendar(){
  const {t,lang} = useLanguage()

 const today=dateKey(),[events,setEvents]=useState(null),[month,setMonth]=useState(today.slice(0,7)),[day,setDay]=useState(''),[city,setCity]=useState(''),[error,setError]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{let active=true;setError(false);listEvents().then(all=>{if(!active)return;const upcoming=all.filter(e=>e.rawDate>=dateKey()).sort((a,b)=>a.rawDate.localeCompare(b.rawDate));setEvents(upcoming);setMonth(upcoming[0]?.rawDate.slice(0,7)||dateKey().slice(0,7))}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[retry])
 const filtered=(events||[]).filter(e=>!city||e.city===city),current=filtered.filter(e=>e.rawDate.startsWith(month)),shown=day?current.filter(e=>e.rawDate===day):current
 const change=m=>{setMonth(m);setDay('')}
 const next=filtered.find(e=>e.rawDate.slice(0,7)>month)
 return <div className="jet-discovery min-h-screen flex flex-col"><Header active="calendar"/><main className="discovery-section catalog-main flex-1">
 <Link to="/" className="breadcrumb">{t('Главная /')}</Link><section className="community-hero"><div><h1>{t('Культурный календарь')}</h1><p>{t('Планируйте встречи, концерты и культурные вечера памирского сообщества.')}</p></div><Link className="primary-action" to="/catalog">{t('Вся афиша ↗')}</Link></section>
 {error?<div className="events-empty mt-6"><h2>{t('Не удалось загрузить календарь')}</h2><button className="secondary-action" onClick={()=>setRetry(x=>x+1)}>{t('Повторить')}</button></div>:events===null?<p role="status" className="mt-6">{t('Загрузка…')}</p>:<div className="culture-calendar-layout">
 <section className="culture-calendar"><label className="community-search">{t('Город')}<select value={city} onChange={e=>{setCity(e.target.value);setDay('')}}><option value="">{t('Все города')}</option>{[...new Set(events.map(e=>e.city).filter(Boolean))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
 <div className="calendar-nav"><button aria-label={t('Предыдущий месяц')} disabled={month<=today.slice(0,7)} className="calendar-arrow" onClick={()=>change(shiftMonth(month,-1))}>‹</button><h2>{(lang==='tg'?tajikMonth(month):monthLabel(month)).replace(/^./,c=>c.toUpperCase())}</h2><button aria-label={t('Следующий месяц')} className="calendar-arrow" onClick={()=>change(shiftMonth(month,1))}>›</button></div>
 <div className="calendar-days">{[t('Пн'),t('Вт'),t('Ср'),t('Чт'),t('Пт'),t('Сб'),t('Вс')].map(d=><span key={d}>{d}</span>)}{monthDays(month).map((d,i)=>d?<button key={d} disabled={d<today} className={'calendar-day '+(current.some(e=>e.rawDate===d)?'has-events ':'')+(day===d?'selected':'')} aria-label={d+(current.some(e=>e.rawDate===d)?t(', есть события'):'')} aria-pressed={day===d} onClick={()=>setDay(day===d?'':d)}>{Number(d.slice(-2))}{current.some(e=>e.rawDate===d)&&<i/>}</button>:<span key={'blank'+i}/>)}</div>
 <div className="flex flex-wrap gap-2 mt-4"><button className="secondary-action" onClick={()=>change(today.slice(0,7))}>{t('Текущий месяц')}</button>{next&&<button className="secondary-action" onClick={()=>change(next.rawDate.slice(0,7))}>{t('Следующее событие')}</button>}</div></section>
 <section className="min-w-0"><div className="section-heading"><div><h2>{day?lang==='tg'?eventDate({rawDate:day},lang):new Date(day+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}):t('События месяца')}</h2><p>{shown.length} {({one:t('событие'),few:t('события')})[new Intl.PluralRules('ru').select(shown.length)]||t('событий')}</p></div>{day&&<button className="inline-action" onClick={()=>setDay('')}>{t('Весь месяц')}</button>}</div>
 {shown.length?<div className="culture-event-list">{shown.map(e=><div key={e.id}><EventCard event={e}/><button className="secondary-action mt-2" onClick={()=>downloadEventIcs(e)}>{t('Добавить в мой календарь')}</button></div>)}</div>:<div className="events-empty"><div><h3>{t('На эту дату событий пока нет')}</h3><p>{t('Выберите другой день или месяц.')}</p></div></div>}</section>
 </div>}</main><Footer/></div>
}

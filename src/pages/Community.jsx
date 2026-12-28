import {useUpcomingEvents} from '../lib/useUpcomingEvents.js'
import {chronology} from '../lib/lineup.js'
import {searchFor} from '../lib/discovery.js'
import {eventDate} from '../lib/language.js'
import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import OrganizerCard from '../components/OrganizerCard.jsx'
import { listPublicOrganizers } from '../lib/community.js'
import { useLanguage } from '../lib/language.js'
export default function Community(){
 const {lang}=useLanguage()
 const tj=lang==='tg'
 const [profiles,setProfiles]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[search,setSearch]=useState('')
 useEffect(()=>{let active=true;setProfiles(null);setError(false);listPublicOrganizers().then(rows=>{if(active)setProfiles(rows)}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[retry])
 const {events,loading,error:failed,retry:again}=useUpcomingEvents()
 const [only,setOnly]=useState(false)
 const upcoming=new Map()
 for(const e of [...events].sort(chronology)){
  if(!upcoming.has(e.organizerId))upcoming.set(e.organizerId,[])
  upcoming.get(e.organizerId).push(e)
 }
 const match=searchFor(search)
 const filtered=(profiles||[]).filter(p=>{
  const rows=upcoming.get(p.organizer_id)||[]
  return (!only||failed||rows.length>0)&&match(p.display_name,p.city,p.bio,...rows.flatMap(e=>[e.title,e.city,e.venue]))
 })
 return <div className="jet-discovery min-h-screen flex flex-col"><Header active="community"/><main className="discovery-section catalog-main flex-1">
 <Link to="/" className="breadcrumb">{tj?'Асосӣ':'Главная'} /</Link>
 <section className="community-hero"><div><h1>{tj?'Одамоне, ки моро муттаҳид мекунанд.':'Люди, которые нас объединяют.'}</h1><p>{tj?'Баргузоркунандагони чорабиниҳои фарҳангӣ, консертҳо ва вохӯриҳо.':'Организаторы культурных событий, концертов и встреч.'}</p></div><Link to="/organizer/profile" className="primary-action">{tj?'Саҳифаи худро созед':'Создать свою страницу'} ↗</Link></section>
 <div className="flex flex-wrap gap-3 mt-5"><Link className="secondary-action" to="/artists">{tj?'Ҳунармандон':'Артисты'}</Link><Link className="secondary-action" to="/calendar">{tj?'Тақвими фарҳангӣ':'Культурный календарь'}</Link></div>
 <div className="section-heading mt-10"><div><h2>{tj?'Баргузоркунандагон':'Организаторы'}</h2>{profiles?.length>0&&<p>{tj?'Ба саҳифаҳои баргузорон обуна шавед.':'Подпишитесь на организаторов, чтобы следить за новыми событиями.'}</p>}</div></div>
 {profiles?.length>0&&<label className="community-search">{tj?'Ҷустуҷӯ':'Поиск'}<input value={search} onChange={e=>setSearch(e.target.value)} placeholder={tj?'Ном ё шаҳр':'Название или город'}/></label>}
 {failed?<button className="secondary-action" onClick={again}>{tj?'Ҷадвалро аз нав бор кунед':'Повторить загрузку расписания'}</button>:profiles?.length>0&&<label className="flex items-center gap-2 my-4"><input type="checkbox" disabled={loading} checked={only} onChange={e=>setOnly(e.target.checked)}/>{tj?'Бо чорабиниҳои наздик':'Только с предстоящими событиями'}</label>}
 {error?<div className="events-empty"><div><h3>{tj?'Саҳифаҳо бор нашуданд':'Не удалось загрузить страницы'}</h3></div><button className="secondary-action" onClick={()=>setRetry(x=>x+1)}>{tj?'Дубора санҷед':'Повторить попытку'}</button></div>:profiles===null?<p role="status">{tj?'Саҳифаҳо бор мешаванд…':'Загружаем страницы…'}</p>:filtered.length?<div className="community-grid">{filtered.map(p=>{
 const rows=upcoming.get(p.organizer_id)||[],first=rows[0]
 return <div key={p.organizer_id} className="min-w-0"><OrganizerCard profile={p}/>
 {first&&<Link className="block py-3 px-4 text-teal-deep break-words" to={'/events/'+first.id}>
 <strong>{tj?'Чорабиниҳо':'Событий'} · {rows.length}</strong><br/>{eventDate(first,lang)} · {first.title} ↗</Link>}</div>
 })}</div>:<div className="events-empty"><div><h3>{search||only?(tj?'Чизе ёфт нашуд':'Ничего не найдено'):(tj?'Ҳоло саҳифае нашр нашудааст':'Пока нет опубликованных страниц')}</h3>
 <p>{search?(tj?'Ном ё шаҳри дигарро нависед.':'Попробуйте другое название или город.'):(tj?'Чорабиниҳоро дар афиша бинед ё саҳифаи худро созед.':'Выберите событие в афише или создайте страницу своей команды.')}</p></div>
 {search||only?<button className="secondary-action" onClick={()=>{setSearch('');setOnly(false)}}>{tj?'Тоза кардан':'Сбросить поиск'}</button>:<Link to="/catalog" className="secondary-action">{tj?'Дидани афиша':'Смотреть афишу'}</Link>}</div>}
 </main><Footer/></div>
}

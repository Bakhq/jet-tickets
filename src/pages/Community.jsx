import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import OrganizerCard from '../components/OrganizerCard.jsx'
import { listPublicOrganizers } from '../lib/community.js'
export default function Community(){
 const [profiles,setProfiles]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[search,setSearch]=useState('')
 useEffect(()=>{let active=true;setProfiles(null);setError(false);listPublicOrganizers().then(rows=>{if(active)setProfiles(rows)}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[retry])
 const filtered=(profiles||[]).filter(p=>[p.display_name,p.city,p.bio].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
 return <div className="jet-discovery min-h-screen flex flex-col"><Header active="community"/><main className="discovery-section catalog-main flex-1">
 <Link to="/" className="breadcrumb">Главная /</Link>
 <section className="community-hero"><div><h1>Люди, которые нас объединяют.</h1><p>Организаторы культурных событий, концертов и встреч памирского сообщества.</p></div><Link to="/organizer/profile" className="primary-action">Создать свою страницу ↗</Link></section>
 <div className="flex flex-wrap gap-3 mt-5"><Link className="secondary-action" to="/artists">Артисты</Link><Link className="secondary-action" to="/calendar">Культурный календарь</Link></div>
 <div className="section-heading mt-10"><div><h2>Организаторы</h2><p>Открывайте страницы и подписывайтесь на тех, чьи события вам интересны.</p></div></div>
 <label className="community-search">Поиск<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Название или город"/></label>
 {error?<div className="events-empty"><div><h3>Не удалось загрузить страницы</h3></div><button className="secondary-action" onClick={()=>setRetry(x=>x+1)}>Повторить попытку</button></div>:profiles===null?<p role="status">Загружаем страницы…</p>:filtered.length?<div className="community-grid">{filtered.map(p=><OrganizerCard key={p.organizer_id} profile={p}/>)}</div>:<div className="events-empty"><div><h3>{search?'Ничего не найдено':'Здесь появятся страницы организаторов'}</h3><p>{search?'Попробуйте другой запрос.':'Создайте свою страницу, чтобы сообщество могло следить за вашими событиями.'}</p></div><Link to="/catalog" className="secondary-action">Смотреть афишу</Link></div>}
 </main><Footer/></div>
}

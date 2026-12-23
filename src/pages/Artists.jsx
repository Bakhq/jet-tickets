import {useEffect,useState} from 'react'
import {Link,useParams} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import JetMark from '../components/JetMark.jsx'
import {setSeo} from '../lib/seo.js'
import ArtistFollow from '../components/ArtistFollow.jsx'
import EventCard from '../components/EventCard.jsx'
import {listArtists,getArtist,listArtistLinks} from '../lib/culture.js'
import {listEvents} from '../lib/api.js'
import './Discovery.css'
import {dateKey,searchFor} from '../lib/discovery.js'
export default function Artists(){
 const {slug}=useParams(),[state,setState]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[search,setSearch]=useState('')
 useEffect(()=>{let active=true;setState(null);setError(false);Promise.all([slug?getArtist(slug):listArtists(),listArtistLinks(),listEvents()]).then(([artists,links,events])=>{if(active)setState({slug,artists,links,events:events.filter(e=>e.rawDate>=dateKey())})}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[slug,retry])
 const associated=a=>(state?.events||[]).filter(e=>state.links.some(l=>l.artist_slug===a.slug&&l.event_id===e.dbId))
 useEffect(()=>{if(slug&&state?.slug===slug&&state?.artists?.published)setSeo('/artists/'+slug,state.artists.display_name+' — Jetūna',state.artists.description?.slice(0,200)||'Выступления артиста на Jetūna.',associated(state.artists).find(e=>e.coverImageUrl)?.coverImageUrl)},[slug,state])
 const artists=slug||state?.slug!==slug?[]:(state?.artists||[]).filter(a=>searchFor(search)(a.display_name,a.slug))
 return <div className="jet-discovery min-h-screen flex flex-col"><Header active="artists"/><main className="discovery-section catalog-main flex-1"><Link className="breadcrumb" to={slug?'/artists':'/'}>{slug?'Артисты /':'Главная /'}</Link>
 {error?<div className="events-empty"><h2>Не удалось загрузить страницы</h2><button className="secondary-action" onClick={()=>setRetry(n=>n+1)}>Повторить</button></div>:!state||state.slug!==slug?<p role="status">Загрузка…</p>:slug?state.artists?<><section className="community-hero artist-hero"><div><div className="community-org-icon mb-4"><JetMark size={42}/></div><h1>{state.artists.display_name}</h1>{associated(state.artists).length>0&&<Link className="artist-next" to={'/events/'+associated(state.artists)[0].id}>Ближайшее выступление · {associated(state.artists)[0].date} · {associated(state.artists)[0].city} ↗</Link>}<p className="whitespace-pre-wrap">{state.artists.description}</p></div><div className="flex flex-wrap gap-3"><ArtistFollow key={state.artists.slug} artist={state.artists}/><Link className="primary-action" to="/calendar">Календарь событий ↗</Link></div></section><div className="section-heading mt-10"><div><h2>Ближайшие выступления</h2></div></div>{associated(state.artists).length?<div className="community-grid">{associated(state.artists).map(e=><EventCard key={e.id} event={e}/>)}</div>:<div className="events-empty"><h3>Новые выступления пока не объявлены</h3><Link to="/catalog" className="secondary-action">Вся афиша</Link></div>}</>:<div className="events-empty"><h2>Страница артиста не найдена</h2><Link to="/artists" className="secondary-action">Все артисты</Link></div>:<><section className="community-hero"><div><h1>Артисты нашего сообщества</h1><p>Знакомьтесь с музыкантами и находите их выступления в афише Jetūna.</p></div><Link className="primary-action" to="/calendar">Календарь ↗</Link></section><label className="community-search mt-7">Поиск<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Имя артиста"/></label><div className="culture-artist-grid">{artists.map(a=>{const events=associated(a),cover=events.find(e=>e.coverImageUrl)?.coverImageUrl;return <Link key={a.slug} to={'/artists/'+a.slug} className="culture-artist-card">{cover?<img src={cover} alt="Афиша ближайшего выступления" loading="lazy"/>:<div className="culture-artist-placeholder"><JetMark size={48}/></div>}<div><h2>{a.display_name}</h2><p>{events.length?events[0].date+' · '+events[0].city:'Выступления пока не объявлены'}</p><span className="inline-action">Страница артиста ↗</span></div></Link>})}</div>{!artists.length&&<div className="events-empty"><h3>{search?'Артисты не найдены':'Страницы артистов появятся здесь'}</h3></div>}</>}
 </main><Footer/></div>
}

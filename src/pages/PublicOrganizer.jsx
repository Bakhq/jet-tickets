import {LoyaltyCard} from '../components/Loyalty.jsx'
import VisitorConsent from '../components/VisitorConsent.jsx'
import {useEffect,useState} from 'react'
import {Link,useLocation,useParams} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import EventCard from '../components/EventCard.jsx'
import JetMark from '../components/JetMark.jsx'
import {getOrganizerProfile,listSaved,changeSaved} from '../lib/community.js'
import {listEvents} from '../lib/api.js'
import {dateKey} from '../lib/discovery.js'
import {useAuth} from '../context/AuthContext.jsx'
export default function PublicOrganizer(){
 const {id}=useParams(),{user}=useAuth(),location=useLocation()
 const uid=user?.is_anonymous?null:user?.id
 const [state,setState]=useState(null),[error,setError]=useState(false),[follow,setFollow]=useState(null),[fault,setFault]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{let live=true;setState(null);setError(false);setFollow(null);setFault('');Promise.all([getOrganizerProfile(id),listEvents()]).then(([profile,events])=>{if(live)setState({profile,events:events.filter(e=>e.organizerId===id&&e.rawDate>=dateKey())})}).catch(()=>{if(live)setError(true)});if(uid)listSaved('follows',uid).then(ids=>{if(live)setFollow(ids.includes(id))}).catch(()=>{if(live)setFault('Не удалось проверить подписку.')});return()=>{live=false}},[id,uid,retry])
 async function toggle(){if(!uid||follow===null||busy)return;setBusy(true);setFault('');try{await changeSaved('follows',uid,id,!follow);setFollow((await listSaved('follows',uid)).includes(id))}catch{setFault('Не удалось изменить подписку. Попробуйте ещё раз.')}finally{setBusy(false)}}
 const profile=state?.profile
 return <div className="jet-discovery min-h-screen flex flex-col"><Header active="community"/><main className="discovery-section catalog-main flex-1"><Link className="breadcrumb" to="/community">Сообщество /</Link>
 {error?<div className="events-empty"><h3>Не удалось загрузить страницу</h3><button className="secondary-action" onClick={()=>setRetry(n=>n+1)}>Повторить попытку</button></div>:state===null?<p role="status">Загрузка…</p>:!profile?<div className="events-empty"><div><h3>Страница ещё не опубликована</h3><p>Профили организаторов доступны только после их публикации.</p></div><Link to="/community" className="secondary-action">Организаторы</Link></div>:<>
 <section className="community-hero"><div><div className="community-org-icon mb-4"><JetMark size={42}/></div>{profile.city&&<p>{profile.city}</p>}<h1>{profile.display_name}</h1>{profile.bio&&<p className="whitespace-pre-wrap">{profile.bio}</p>}</div>
 {uid===id?<Link className="primary-action" to="/organizer/profile">Редактировать страницу ↗</Link>:!uid?<Link className="primary-action" to="/auth" state={{from:location}}>Войти и подписаться</Link>:<div><button className="primary-action" disabled={busy||follow===null} onClick={toggle}>{busy?'Сохраняем…':follow?'Вы подписаны · отменить':'Подписаться'}</button>{fault&&<p role="alert">{fault} <button onClick={()=>setRetry(n=>n+1)}>Повторить</button></p>}</div>}</section>
 {!uid&&new URLSearchParams(location.search).has("friend")&&<div className="my-5 rounded-2xl bg-white border border-border p-5"><h2 className="font-bold mb-3">Вас приглашают в программу лояльности</h2><Link className="primary-action" to="/auth" state={{from:location}}>Войти и посмотреть условия</Link></div>}
 {uid&&uid!==id&&<LoyaltyCard key={"loyalty"+uid+id+location.search} owner={id} referral={new URLSearchParams(location.search).get("friend")}/>}
 {uid&&uid!==id&&<VisitorConsent key={uid+id} owner={id}/>}
 <div className="section-heading mt-10"><div><h2>Ближайшие события</h2><p>Следите за афишей организатора.</p></div></div>
 {state.events.length?<div className="editorial-grid catalog-grid">{state.events.map(e=><EventCard key={e.id} event={e}/>)}</div>:<div className="events-empty"><div><h3>Нет предстоящих событий</h3></div><Link className="secondary-action" to="/catalog">Вся афиша</Link></div>}
 </>}
 </main><Footer/></div>
}

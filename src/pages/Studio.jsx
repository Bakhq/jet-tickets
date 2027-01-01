import {useEffect,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'
import {useAuth} from '../context/AuthContext.jsx'
import {useLanguage,eventDate} from '../lib/language.js'
import {supabase} from '../lib/supabaseClient.js'
import {listEvents} from '../lib/api.js'
import {listArtistLinks} from '../lib/culture.js'
import {dateKey} from '../lib/discovery.js'
import PosterDownload from '../components/PosterDownload.jsx'

export default function Studio(){
 const {user,loading}=useAuth()
 const location=useLocation()
 const {lang}=useLanguage()
 const tj=lang==='tg'
 return <StaticPage lang={lang} title={tj?'Утоқи ҳунарманд':'Кабинет артиста'} lead={tj?'Обуначиён, дархостҳо ва консертҳо':'Подписчики, запросы по городам и выступления'}>
 {loading?'…':user&&!user.is_anonymous?<Dashboard key={user.id} lang={lang}/>:<Link className="primary-action" state={{from:location}} to="/auth">{tj?'Ворид шудан':'Войти в кабинет'}</Link>}
 <p>{tj?'Барои дастрасӣ ё ислоҳи маълумот ба мо нависед.':'Для подтверждения доступа или изменения биографии отправьте ссылку на страницу артиста через контакты Jetūna.'} <Link className="underline" to="/contacts">{tj?'Тамос':'Контакты'} →</Link></p>
 </StaticPage>
}

function Dashboard({lang}){
 const tj=lang==='tg'
 const [data,set]=useState(null),[retry,reload]=useState(0)
 useEffect(()=>{
  let active=true
  set(null)
  Promise.all([supabase.rpc('my_artist_dashboard'),listArtistLinks(),listEvents()]).then(([result,links,events])=>{
   if(result.error)throw result.error
   if(active)set(result.data.map(a=>({...a,shows:events.filter(e=>links.some(l=>l.artist_slug===a.slug&&l.event_id===e.dbId))})))
  }).catch(()=>{if(active)set(false)})
  return ()=>{active=false}
 },[retry])
 if(data===null)return <p role="status">…</p>
 if(!data)return <button onClick={()=>reload(retry+1)}>{tj?'Хато. Такрор кунед':'Ошибка загрузки. Повторить'}</button>
 if(!data.length)return <p>{tj?'Саҳифа пайваст нашудааст':'К этому аккаунту пока не привязана опубликованная страница артиста.'}</p>
 return data.map(a=><section className="rounded-3xl p-6 border border-border bg-white grid gap-4" key={a.slug}>
 <Link className="font-bold text-2xl" to={'/artists/'+a.slug}>{a.name} ↗</Link>
 <p>{a.bio}</p>
 <strong>{tj?'Обуначиён':'Подписчики'} · {a.followers}</strong>
 <h2 className="font-semibold">{tj?'Дархостҳо':'Запросы на концерт'} · {a.cities.reduce((n,c)=>n+c.total,0)}</h2>
 {a.cities.map(c=><div key={c.city}>{c.city} · {c.total}<meter className="block w-full" aria-label={c.city} value={c.total} max={a.cities[0].total}/></div>)}
 <h2 className="font-semibold">{tj?'Баромадҳо':'Выступления'} · {a.shows.length}</h2>
 {a.shows.map(e=><div key={e.id}><Link className="underline" to={'/events/'+e.id}>{eventDate(e,lang)} · {e.title} ↗</Link>
 {e.status==='active'&&e.rawDate>=dateKey()&&<PosterDownload event={e}/>}</div>)}
 </section>)
}

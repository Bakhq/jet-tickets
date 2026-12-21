import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import TelegramNotice from './TelegramNotice.jsx'
import EventCard from './EventCard.jsx'
import {listAudience,markNotification} from '../lib/audience.js'
export default function Audience({uid,mode='notifications'}){
 const [state,setState]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 const isFeed=mode==='notifications'
 useEffect(()=>{let live=true;setState(null);setError(false);listAudience(uid).then(data=>{if(live)setState(data)}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[uid,retry])
 async function mark(e){if(busy)return;setBusy(true);setNotice('');try{await markNotification(e);setRetry(v=>v+1)}catch{setNotice('Не удалось отметить уведомление. Обновите список.')}finally{setBusy(false)}}
 const rows=state?.[mode]||[]
 return <div><p className="text-muted text-sm mb-5">{isFeed?'Предстоящие опубликованные события артистов и организаторов, на которых вы подписаны. Обновления видны здесь; email и push-рассылки не включены.':'Подборка по вашим подпискам и категориям избранного. История просмотров не используется.'}</p>
 {isFeed&&<TelegramNotice/>}
 {error?<div className="events-empty"><h3>Не удалось загрузить список</h3><button className="secondary-action" onClick={()=>setRetry(v=>v+1)}>Повторить</button></div>:!state?<p role="status">Загрузка…</p>:<>
 {isFeed&&<div className="flex items-center justify-between gap-3 mb-4"><p role="status">Непрочитанных: {rows.filter(e=>!e.read).length}</p><button className="rsvp-secondary" onClick={()=>setRetry(v=>v+1)}>Обновить</button></div>}
 {notice&&<p role="alert">{notice}</p>}
 {rows.length?<div className="community-grid">{rows.map(e=><div key={e.dbId} className="flex flex-col gap-2 min-w-0"><EventCard event={e}/>{isFeed&&<button className="rsvp-secondary" disabled={e.read||busy} onClick={()=>mark(e)}>{e.read?'Прочитано':'Отметить прочитанным'}</button>}</div>)}</div>:<div className="events-empty"><div><h3>{isFeed?'Пока нет уведомлений':'Пока нет персональной подборки'}</h3><p>Подпишитесь на любимых артистов или организаторов, чтобы видеть их события.</p></div><Link className="secondary-action" to="/artists">Найти артистов</Link></div>}
 </>}</div>
}

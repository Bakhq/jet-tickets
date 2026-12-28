import { useLanguage } from '../lib/language.js'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import EventCard from './EventCard.jsx'
import {listAudience,markNotification} from '../lib/audience.js'
export default function Audience({uid,mode='notifications'}){
  const {t} = useLanguage()

 const [state,setState]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 const isFeed=mode==='notifications'
 useEffect(()=>{
  let live=true,loading=false
  async function refresh(){
   if(loading||!live)return
   loading=true
   try{
    const next=await listAudience(uid)
    if(live){setState(next);setError(false)}
   }catch{if(live)setError(true)}
   finally{loading=false}
  }
  function visible(){if(!document.hidden)refresh()}
  refresh()
  if(!isFeed)return ()=>{live=false}
  const timer=setInterval(visible,300000)
  document.addEventListener('visibilitychange',visible)
  return ()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',visible)}
 },[uid,retry,isFeed])
 async function mark(e){if(busy)return;setBusy(true);setNotice('');try{await markNotification(e);setRetry(v=>v+1)}catch{setNotice('Не удалось отметить уведомление. Обновите список.')}finally{setBusy(false)}}
 const rows=state?.[mode]||[]
 return <div><p className="text-muted text-sm mb-5">{isFeed?t('Предстоящие опубликованные события артистов и организаторов, на которых вы подписаны. Обновления видны здесь; email и push-рассылки не включены.'):t('Подборка по вашим подпискам и категориям избранного. История просмотров не используется.')}</p>
 {error?<div className="events-empty"><h3>{t('Не удалось загрузить список')}</h3><button className="secondary-action" onClick={()=>setRetry(v=>v+1)}>{t('Повторить')}</button></div>:!state?<p role="status">{t('Загрузка…')}</p>:<>
 {isFeed&&<div className="flex items-center justify-between gap-3 mb-4"><p role="status">{t('Непрочитанных:')} {rows.filter(e=>!e.read).length}</p><button className="rsvp-secondary" onClick={()=>setRetry(v=>v+1)}>{t('Обновить')}</button></div>}
 {notice&&<p role="alert">{t(notice)}</p>}
 {rows.length?<div className="community-grid">{rows.map(e=><div key={e.dbId} className="flex flex-col gap-2 min-w-0"><EventCard event={e}/>{isFeed&&<button className="rsvp-secondary" disabled={e.read||busy} onClick={()=>mark(e)}>{e.read?t('Прочитано'):t('Отметить прочитанным')}</button>}</div>)}</div>:<div className="events-empty"><div><h3>{isFeed?t('Пока нет уведомлений'):t('Пока нет персональной подборки')}</h3><p>{t('Подпишитесь на любимых артистов или организаторов, чтобы видеть их события.')}</p></div><Link className="secondary-action" to="/artists">{t('Найти артистов')}</Link></div>}
 </>}</div>
}

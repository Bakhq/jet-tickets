import {useLanguage} from '../lib/language.js'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'
import Audience from './Audience.jsx'

const categories={reviews:'Решения по отзывам',24:'За сутки',2:'За два часа',change:'Изменения афиши',cancel:'Отмена',points:'Баллы',feed:'Афиши по подпискам'}
function schedule(s){
 return [s.day?.split('-').reverse().join('.'),s.time&&s.time+' МСК',s.city,s.venue,s.address].filter(Boolean).join(' · ')
}
function read(key){
 try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
export default function NotificationCenter({uid}){
 const {t}=useLanguage()

 const key='jetuna:notifications:1:'+uid
 const [reviews,setReviews]=useState([])
 const [prefs,setPrefs]=useState(()=>read(key))
 const [data,setData]=useState(null),[failed,fail]=useState(false),[retry,reload]=useState(0)
 const [temporary,warn]=useState(false)
 function save(next){
  setPrefs(next)
  try{localStorage.setItem(key,JSON.stringify(next));warn(false)}catch{warn(true)}
 }
 useEffect(()=>{
  let live=true,pending=false
  async function load(){
   if(pending||document.hidden)return
   pending=true
   try{
    const r=await supabase.rpc('notification_center',{},{get:true})
    if(r.error||!Array.isArray(r.data?.events)||!Array.isArray(r.data?.cards))throw Error()
    if(live){setData(r.data);fail(false)}
    const updates=await supabase.rpc('audience_feedback',{action:'updates'})
    if(live&&Array.isArray(updates.data))setReviews(updates.data)
   }catch{if(live)fail(true)}finally{pending=false}
  }
  load()
  const timer=setInterval(load,60000)
  document.addEventListener('visibilitychange',load)
  return ()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',load)}
 },[retry])
 const rows=prefs.off?.reviews?[]:reviews.map(r=>({id:'review/'+r.id+'/'+r.decided,title:r.state==='published'?'Ваш отзыв опубликован':'Отзыв не опубликован',body:r.title,slug:r.slug}))
 for(const event of data?.events||[]){
  for(const kind of [event.kind,event.hours].filter(Boolean)){
   if(prefs.off?.[kind])continue
   const title=kind==='cancel'?'Мероприятие отменено':kind==='change'?'Афиша обновлена':kind===2?'До начала не больше двух часов':'До начала не больше суток'
   rows.push({id:[event.id,event.revision,kind].join('/'),title,body:event.title,event})
  }
 }
 for(const card of data?.cards||[]){
  const diff=card.points-(prefs.balances?.[card.id]||0)
  if(!prefs.off?.points&&diff)rows.push({id:'card/'+card.id,card,title:diff>0?'Начислено баллов · +'+diff:'Баланс уменьшился на '+(-diff),body:card.title+' · Сейчас '+card.points+' баллов'})
 }
 const unread=r=>r.card||!prefs.seen?.includes(r.id)
 function mark(items){
  const balances={...prefs.balances}
  const seen=new Set(prefs.seen||[])
  for(const r of items){
   if(r.card)balances[r.card.id]=r.card.points
   else seen.add(r.id)
  }
  save({...prefs,balances,seen:[...seen].slice(-1000)})
 }
 return <>
 <section aria-label={t("События и баллы")} className="grid gap-3 mb-6 min-w-0">
  <div className="flex flex-wrap gap-3 items-center justify-between">
   <h3 className="font-bold text-lg">{t("События и баллы")}{data?' · '+rows.filter(unread).length+' новых':''}</h3>
   <button className="inline-action" onClick={()=>reload(v=>v+1)}>{t("Проверить сейчас")}</button>
  </div>
  <p className="text-sm text-muted">Напоминания для избранного, регистраций и оплаченных заказов. Изменения за 30 дней и разница баллов с последней отметки. События и баллы обновляются каждую минуту, подписки — каждые пять минут, пока открыт раздел.</p>
  <details className="rounded-xl border bg-white p-4">
   <summary className="cursor-pointer font-semibold">{t("Настроить уведомления")}</summary>
   <div className="grid sm:grid-cols-2 gap-3 my-4">{Object.entries(categories).map(([id,title])=>
    <label key={id}><input type="checkbox" checked={!prefs.off?.[id]} onChange={e=>save({...prefs,off:{...prefs.off,[id]:!e.target.checked}})}/> {t(title)}</label>)}</div>
   <p className="text-sm">{t("Настройки и отметки для событий и баллов сохраняются в этом браузере. Продажи и приглашения настраиваются отдельно ниже.")}</p>
  </details>
  {temporary&&<p>{t("Браузер не сохранил настройки. Они действуют до обновления страницы.")}</p>}
  {failed?<p role="alert">{t("Не удалось обновить уведомления. Повторите проверку.")}</p>:!data?<p>{t("Проверяем события…")}</p>:!rows.length?<p>{t("Новых изменений и напоминаний нет.")}</p>:null}
  {rows.filter(unread).length>1&&<button className="secondary-action" onClick={()=>mark(rows)}>{t("Отметить все прочитанными")}</button>}
  {rows.map(r=><article key={r.id} className={'rounded-2xl p-4 border break-words '+(unread(r)?'bg-teal/10':'bg-white')}>
   <div className="text-xs tracking-wide font-semibold mb-2">{t("Jetūna · Уведомления")}</div>
   {r.slug&&<Link className="underline mr-3" to={'/events/'+encodeURIComponent(r.slug)}>{t("К отзывам")}</Link>}
   <strong className={r.event?.kind==='cancel'?'text-danger':''}>{t(r.title)}</strong>
   <p className="my-1">{r.body}</p>
   {r.event&&<>
    {r.title==='Афиша обновлена'&&r.event.previous&&schedule(r.event.previous)!==schedule(r.event.schedule)&&<p className="text-muted text-sm">{t("Было ·")} {schedule(r.event.previous)}</p>}
    <p>{schedule(r.event.schedule)}</p>
    {r.event.slug&&<Link className="inline-action mr-4" to={'/events/'+encodeURIComponent(r.event.slug)}>{t("К афише ↗")}</Link>}
   </>}
   {unread(r)?<button className="underline text-sm mt-2" onClick={()=>mark([r])}>{t("Отметить прочитанным")}</button>:<span className="text-sm text-muted">{t("Прочитано")}</span>}
  </article>)}
 </section>
 {!prefs.off?.feed&&<Audience uid={uid} mode="notifications"/>}
 </>
}

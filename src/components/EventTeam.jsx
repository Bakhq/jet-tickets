import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'
import {useLanguage} from '../lib/language.js'
import GuestPass from './GuestPass.jsx'

async function request(op,args={}){
 const {data,error}=await supabase.rpc('team_workspace',{op,args})
 if(error||!data)throw Error()
 return data
}
function useWords(){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 return {t,labels:{
  owner:t('Владелец','Соҳиб'),admin:t('Администратор события','Маъмури чорабинӣ'),
  manager:t('Менеджер','Менеҷер'),gate:t('Контролёр','Назоратчӣ'),
  ticket_admit:t('Вход по билету','Вуруд бо чипта'),remove:t('Доступ отозван','Дастрасӣ бекор шуд'),admit:t('Вход подтверждён','Вуруд тасдиқ шуд')
 }}
}
export default function EventTeam({uid}){
 const {t,labels}=useWords()
 const [events,setEvents]=useState(null),[selected,select]=useState(''),[revision,refresh]=useState(0)
 useEffect(()=>{
  let live=true
  request('events').then(rows=>{if(live)setEvents(rows)}).catch(()=>{if(live)setEvents(false)})
  return ()=>{live=false}
 },[revision])
 const event=events&&events.find(e=>e.id===selected)
 return <section className="grid gap-4 min-w-0">
  <div className="bg-white rounded-2xl border border-border p-4">
   <p>{t('Для доступа передайте владельцу события свой ID Jetūna.','Барои дастрасӣ ID-и Jetūna-и худро ба соҳиби чорабинӣ диҳед.')}</p>
   <input aria-label="ID Jetūna" readOnly value={uid} onFocus={e=>e.target.select()} className="w-full text-sm p-2 mt-2 border rounded-lg"/>
  </div>
  <button className="underline justify-self-start" onClick={()=>{setEvents(null);refresh(n=>n+1)}}>{t('Обновить мероприятия','Нав кардани чорабиниҳо')}</button>
  {!events?<p role="status">{events===false?t('Не удалось загрузить список','Рӯйхат бор нашуд'):t('Загрузка…','Боргирӣ…')}</p>:
   !events.length?<p>{t('Нет доступных событий. После назначения роли обновите список.','Чорабинии дастрас нест. Пас аз таъини нақш рӯйхатро нав кунед.')}</p>:
   <label className="min-w-0">{t('Мероприятие','Чорабинӣ')}
    <select aria-label={t('Мероприятие','Чорабинӣ')} className="w-full block p-3 border rounded-xl min-w-0" value={event?selected:''} onChange={e=>select(e.target.value)}>
     <option value="">{t('Выберите событие','Чорабиниро интихоб кунед')}</option>
     {events.map(e=><option key={e.id} value={e.id}>{e.title} · {e.day} · {labels[e.duty]}</option>)}
    </select>
   </label>}
  {event&&<TeamPanel key={event.id} event={event}/>}
 </section>
}

function TeamPanel({event}){
 const {t,labels}=useWords()
 const [data,set]=useState(null),[version,reload]=useState(0),[busy,lock]=useState(false),[notice,report]=useState('')
 const [member,identify]=useState(''),[duty,choose]=useState('gate')
 const id=event.id
 useEffect(()=>{
  let live=true
  request('summary',{event:id}).then(row=>{if(live)set(row)}).catch(()=>{if(live)set(false)})
  return ()=>{live=false}
 },[id,version])
 const refresh=()=>reload(n=>n+1)
 async function save(op,target){
  if(busy||!window.confirm([event.title,op==='assign'?labels[duty]:t('Отозвать доступ?','Дастрасиро бекор мекунед?'),target].join(' · ')))return
  lock(true);report('')
  try{
   await request(op,{event:id,member:target,duty})
   identify('');choose('gate');report(t('Изменения сохранены','Тағйирот сабт шуд'));refresh()
  }catch{report(t('Проверьте ID и права доступа.','ID ва ҳуқуқи дастрасиро санҷед.'));refresh()}
  finally{lock(false)}
 }
 if(!data)return <p role="status">{data===false?t('Нет доступа или произошла ошибка. Обновите мероприятия.','Дастрасӣ нест ё хато рӯй дод. Чорабиниҳоро нав кунед.'):t('Загрузка…','Боргирӣ…')}</p>
 return <div className="min-w-0 grid gap-4">
  <strong>{t('Ваша роль','Нақши шумо')} · {labels[data.duty]}</strong>
  {data.guests!=null&&<div className="rounded-2xl p-4 bg-[#103f39] text-white flex gap-5 flex-wrap">
   <span>{t('В списке гостей','Дар рӯйхат')} · {data.guests}</span>
   <span>{t('Прошли','Ворид шуданд')} · {data.admitted}</span>
   {data.tickets!=null&&<span>{t('Прошли по билетам','Бо чипта ворид шуданд')} · {data.entered} / {data.tickets}</span>}
   <button className="underline" onClick={refresh}>{t('Обновить','Нав кардан')}</button>
  </div>}
  {['owner','admin','gate'].includes(data.duty)&&<GuestPass event={{eventId:id}} onUsed={refresh}/>}
  {data.duty==='owner'&&<>
   <form className="culture-form" onSubmit={e=>{e.preventDefault();save('assign',member.trim())}}>
    <h2 className="font-bold">{t('Назначить или изменить роль','Таъин ё тағйири нақш')}</h2>
    <p>{t('Контролёр проверяет QR билетов и приглашений. Менеджер видит число гостей и проходов. Администратор события получает обе возможности и журнал. Только владелец назначает роли.','Назоратчӣ QR-и чиптаҳо ва даъватномаҳоро месанҷад. Менеҷер шумораи меҳмонон ва воридшудагонро мебинад. Маъмур ҳар ду имконият ва дафтари амалҳоро дорад. Танҳо соҳиб нақшҳоро таъин мекунад.')}</p>
    <label>{t('ID сотрудника','ID-и корманд')}<input required value={member} onChange={e=>identify(e.target.value.trim())} pattern="[0-9A-Fa-f]{8}(-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}"/></label>
    <label>{t('Роль','Нақш')}<select aria-label={t('Роль','Нақш')} value={duty} onChange={e=>choose(e.target.value)}>{['gate','manager','admin'].map(k=><option value={k} key={k}>{labels[k]}</option>)}</select></label>
    <button disabled={busy} className="primary-action">{t('Сохранить роль','Сабти нақш')}</button>
   </form>
   <p role="status">{notice}</p>
   {data.members.map(m=><div key={m.id} className="border-b pb-3">
    <strong>{m.name} · {labels[m.duty]}</strong><p className="break-all text-sm">{m.id}</p>
    <button className="text-danger" disabled={busy} onClick={()=>save('remove',m.id)}>{t('Отозвать доступ','Бекор кардани дастрасӣ')}</button>
   </div>)}
  </>}
  {data.log&&<details><summary className="font-bold cursor-pointer">{t('Журнал действий','Дафтари амалҳо')} · {data.log.length}/50</summary>
   {data.log.map((r,i)=><div className="py-2 border-b text-sm break-words" key={i}>
    <strong>{labels[r.action]}</strong> · {new Date(r.at_time).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК
    <p className="break-all">ID · {r.actor}{r.subject&&' → '+r.subject}</p>
   </div>)}
  </details>}
 </div>
}

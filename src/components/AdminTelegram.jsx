import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'

export default function AdminTelegram(){
 const [info,setInfo]=useState(null)
 const [busy,setBusy]=useState(true)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
  let live=true
  supabase.rpc('admin_telegram_settings',{op:'status'}).then(({data,error})=>{
   if(live){ setInfo(data);setFailed(!!error||!data?.state);setBusy(false) }
  },()=>{if(live){setFailed(true);setBusy(false)}})
  return ()=>{live=false}
 },[])
 async function update(op){
  if(busy)return
  setBusy(true)
  try{
   const {data,error}=await supabase.rpc('admin_telegram_settings',{op})
   if(error||!data?.state)throw Error()
   setInfo(data);setFailed(false)
  }catch{setFailed(true)}finally{setBusy(false)}
 }
 const on=info?.state==='on'
 return <section className="bg-white rounded-2xl border border-border p-5 my-5" aria-labelledby="tg-admin-title">
  <h2 id="tg-admin-title" className="text-xl font-semibold">Уведомления администратора в Telegram</h2>
  <p className="text-sm my-3">Новые заявки на публикацию, организаторы и сбои связи. Сводка за вчера — в 10:00 МСК. В личный чат @JetonaBot отправляются только общие показатели и ссылки.</p>
  <p role="status" className="text-sm mb-3">{failed?'Не удалось проверить настройки. Обновите страницу и проверьте двухфакторный вход.':busy?'Проверяем…':info?.state==='unlinked'?'Сначала подключите Telegram.':on?'Включены · проверка каждые 5 минут':'Отключены'}</p>
  {info?.last_sent&&<p className="text-sm mb-3">Последняя отправка · {new Date(info.last_sent).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</p>}
  {failed?<button className="underline" disabled={busy} onClick={()=>update('status')}>Проверить ещё раз</button>:info?.state==='unlinked'?<Link className="underline" to="/account?section=profile">Подключить в профиле</Link>:info?.state&&<div className="flex flex-wrap gap-3">
   <button className="bg-ink text-white py-3 px-4 rounded-xl" disabled={busy} onClick={()=>update(on?'disable':'enable')}>{on?'Отключить уведомления':'Включить уведомления'}</button>
   {on&&<button className="underline" disabled={busy} onClick={()=>update('status')}>Обновить статус</button>}
  </div>}
  {on&&info.first&&<p className="text-sm mt-2">Первая сводка ожидается в течение 5 минут.</p>}
 </section>
}

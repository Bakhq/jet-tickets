import {useEffect,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'
import {useLanguage} from '../lib/language.js'

export default function SaleAlerts({event,uid}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const location=useLocation()
 const [rows,setRows]=useState(null),[retry,reload]=useState(0)
 const [busy,lock]=useState(false),[error,fail]=useState(false)
 useEffect(()=>{
  if(!uid)return
  let live=true,timer
  const refresh=()=>reload(n=>n+1)
  if(!busy){
   window.addEventListener('focus',refresh)
   if(!event)timer=window.setInterval(()=>{if(!document.hidden)refresh()},60000)
   supabase.rpc('my_sale_alerts',{}, {get:true}).then(({data,error})=>{
    if(live)setRows(!error&&Array.isArray(data)?data:false)
   }).catch(()=>{if(live)setRows(false)})
  }
  return ()=>{live=false;window.clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[uid,busy,retry,event])
 async function change(id,enabled){
  if(busy)return
  lock(true);fail(false)
  try{
   const {data,error}=await supabase.rpc('set_sale_alert',{event_arg:id,enabled_arg:enabled})
   if(error||data!==enabled)throw Error()
   setRows(null)
  }catch{fail(true)}
  finally{lock(false)}
 }
 const current=Array.isArray(rows)&&rows.find(r=>r.id===event?.dbId)
 const status={
  open:t('Продажи открыты','Фурӯш оғоз шуд'),
  waiting:t('Ожидаем начала продаж','Интизори оғози фурӯш'),
  closed:t('Событие больше недоступно для покупки','Харид барои ин чорабинӣ дастрас нест')
 }
 const cancel=t('Отписаться','Қатъи обуна')
 const alerts='/account?section=notifications'
 return <section className={'my-4 rounded-2xl border p-4 '+(event?'border-white/30 text-white':'border-border bg-white text-ink-2')}>
  <h3 className="font-bold text-lg">{t('Лист ожидания','Рӯйхати интизорӣ')}</h3>
  <p className="text-sm my-2">{event?t('При открытии продаж появится уведомление в вашем кабинете. Подписка не бронирует место.','Ҳангоми оғози фурӯш дар утоқи шумо огоҳӣ пайдо мешавад. Обуна ҷойро банд намекунад.'):t('Здесь появятся сообщения о начале продаж.','Паёмҳои оғози фурӯш дар ин ҷо пайдо мешаванд.')}</p>
  {!uid?<Link className="underline" to="/auth" state={{from:location}}>{t('Войти, чтобы узнать о начале продаж','Барои огоҳӣ аз оғози фурӯш ворид шавед')}</Link>:
   rows===null?<p role="status">{t('Загрузка…','Боргирӣ…')}</p>:
   rows===false?<button onClick={()=>reload(n=>n+1)}>{t('Не удалось загрузить. Повторить','Боргирӣ нашуд. Такрор кунед')}</button>:
   event?<div className="flex flex-wrap gap-3 items-center">
    {current&&<p role="status">{status[current.state]}</p>}
    <button className="font-semibold underline" disabled={busy} onClick={()=>change(event.dbId,!current)}>
     {current?cancel:t('Сообщить о начале продаж','Аз оғози фурӯш хабар диҳед')}
    </button>
    {current&&<Link className="underline" to={alerts}>{t('Мои уведомления','Огоҳиҳои ман')} ↗</Link>}
   </div>:<>
    {!rows.length&&<p>{t('Вы пока не выбрали ни одной афиши.','Шумо ҳоло ягон эълонро интихоб накардаед.')}</p>}
    {rows.map(r=><div key={r.id} className="py-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
     <div className="min-w-0 break-words">
      {r.slug&&<Link className="underline" to={'/events/'+encodeURIComponent(r.slug)}>{r.title}</Link>}
      <p className="text-sm">{r.day?.split('-').reverse().join('.')}</p>
      <strong className={r.state==='open'?'text-teal-deep':''}>{status[r.state]}</strong>
     </div>
     <button className="underline" disabled={busy} onClick={()=>change(r.id,false)}>{cancel}</button>
    </div>)}
    <button disabled={busy} className="text-sm font-semibold underline mt-3" onClick={()=>reload(n=>n+1)}>{t('Обновить список','Нав кардани рӯйхат')}</button>
   </>}
  {event&&event.id!=='bakhrom-kodir-kvartirnik-2027'&&current?.state!=='open'&&<small>{t('Продажа билетов временно недоступна.','Фурӯши чиптаҳо муваққатан дастнорас аст.')}</small>}
  {error&&<p role="alert">{t('Изменение не подтверждено. Проверьте подписку.','Тағйирот тасдиқ нашуд. Обунаро санҷед.')}</p>}
 </section>
}

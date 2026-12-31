import {partnerCode} from '../lib/campaignLetter.js'
import {useCallback,useEffect,useRef,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'
import {useLanguage} from '../lib/language.js'
import {dateKey} from '../lib/discovery.js'
import SeatMap from './SeatMap.jsx'

const money=value=>value.toLocaleString('ru-RU')+' ₽'
export default function TicketHold({event,user}){
 const {lang}=useLanguage()
 const location=useLocation()
 const preview=<SeatMap layout={event.layout} tiers={event.tiers}/>
 if(!event.holdsEnabled||event.status!=='active'||event.rawDate<dateKey()||user?.id===event.organizerId)return preview
 if(!user||user.is_anonymous)return <>{preview}<Link className="underline block mb-5" to="/auth" state={{from:location}}>
  {lang==='tg'?'Барои банд кардан ворид шавед':'Войти для бронирования'}
 </Link></>
 return <Booking event={event} tj={lang==='tg'}/>
}

function Booking({event,tj}){
 const partner=partnerCode(useLocation().search)
 const t=(ru,tg)=>tj?tg:ru
 const [data,set]=useState(null),[notice,report]=useState(''),[busy,lock]=useState(false)
 const [time,tick]=useState(Date.now())
 const pending=useRef(false)
 const id=event.dbId
 const run=useCallback(async(op='status',args={})=>{
  if(pending.current)return
  pending.current=true;lock(true)
  const request=async(action,values)=>{
   const response=await supabase.rpc('ticket_hold',{event_arg:id,op:action,args:values})
   if(response.error||!response.data?.state)throw Error()
   return response.data
  }
  try{
   if(op==="loyalty"){
    const r=await supabase.rpc("loyalty",{op:"apply",args:{event:id,hold:args.id}})
    if(r.error)throw r.error
    if(!r.data?.applied){report("noCard");return}
    op="status";args={}
   }
   let result=await request(op,args)
   if(result.state==='slow_down'){report('slow');return}
   if(result.state==='invalid_code'){report('invalid');return}
   if(result.state==='unavailable'){
    report('conflict')
    result=await request('status',{})
   }else report(op==='cancel'&&result.state==='ready'?'cancelled':'')
   const now=Date.now()
   tick(now)
   set({...result,deadline:now+Date.parse(result.expires)-Date.parse(result.server_time)})
  }catch{set(null);report('error')}
  finally{lock(false);pending.current=false}
 },[id])
 useEffect(()=>{
  run()
  const refresh=()=>run()
  window.addEventListener('focus',refresh)
  return ()=>window.removeEventListener('focus',refresh)
 },[run])
 useEffect(()=>{
  if(data?.state!=='held')return
  const timer=setInterval(()=>{
   tick(Date.now())
   if(Date.now()>=data.deadline){clearInterval(timer);run()}
  },1000)
  return ()=>clearInterval(timer)
 },[data,run])
 const messages={
  noCard:t("На карте пока нет скидки или программа выключена.","Ҳоло корт тахфиф надорад ё барнома ғайрифаъол аст."),
  slow:t('Слишком много попыток. Повторите через минуту.','Кӯшишҳо зиёданд. Пас аз як дақиқа такрор кунед.'),
  invalid:t('Промокод недействителен.','Рамзи тахфиф эътибор надорад.'),
  conflict:t('Места недоступны или превышен лимит. Выберите заново.','Ҷой дастрас нест ё маҳдудият гузашт. Дубора интихоб кунед.'),
  cancelled:t('Бронь отменена.','Банд бекор шуд.'),
  error:t('Не удалось проверить бронь. Обновите статус перед повтором.','Санҷиши банд имконнопазир шуд. Ҳолатро нав кунед.')
 }
 const seconds=Math.max(0,Math.floor((data?.deadline-time)/1000))
 const hold=units=>run('hold',{units,revision:event.moderationRevision,columns:event.layout.columns})
 const booking={hold,inventory:data?.inventory||[],busy}
 return <section className="my-5 rounded-2xl bg-white border border-border p-4 min-w-0">
  <h2 className="font-bold text-xl">{t('Временная бронь','Банди муваққатӣ')}</h2>
  <p className="text-sm my-3">{t('До 10 минут, максимум 10 билетов. Без оплаты. Бронь не даёт права входа.','То 10 дақиқа, на бештар аз 10 чипта. Бе пардохт. Банд ҳуқуқи вуруд намедиҳад.')}</p>
  {notice&&<p role="status">{messages[notice]}</p>}
  {data?.state==='closed'&&<p>{t('Бронирование закрыто','Банд кардан баста аст')}</p>}
  {data?.state==='ready'&&(event.layout.columns?
    <SeatMap tiers={event.tiers} layout={event.layout} booking={booking}/>:
    <Quantity key={JSON.stringify(data.inventory)} event={event} booking={booking} t={t}/>)}
  {data?.state==='held'&&<>
   <strong className="text-xl tabular-nums" role="timer">{t('Осталось','Боқӣ монд')} · {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>
   <ul>{data.units.map((unit,i)=><li key={i} className="break-words py-1">
    {event.tiers.find(r=>r.id===unit.tier)?.name}
    {unit.row&&' · '+t('Ряд','Қатор')+' '+unit.row+' · '+t('место','ҷой')+' '+unit.pos} · {money(unit.price)}
   </li>)}</ul>
   {!data.promo&&<button type="button" className="underline my-2" disabled={busy} onClick={()=>run("loyalty",{id:data.id})}>{t("Скидка по карте","Тахфифи корт")}</button>}
   {data.promo?<p className="break-all">{data.promo} · −{money(data.discount)}
    <button className="underline ml-2" disabled={busy} onClick={()=>run('promo',{id:data.id,code:''})}>{t('Убрать скидку','Хориҷ кардани тахфиф')}</button>
   </p>:<form className="flex flex-wrap gap-2 my-3" onSubmit={e=>{
    e.preventDefault()
    const code=new FormData(e.currentTarget).get('code').trim()
    if(code)run('promo',{id:data.id,code})
   }}>
    <input key={partner} defaultValue={partner} required maxLength={30} name="code" className="min-w-0 border rounded-xl p-2" aria-label={t('Промокод','Рамзи тахфиф')} placeholder={t('Промокод','Рамзи тахфиф')}/>
    <button disabled={busy} className="secondary-action">{t('Применить','Татбиқ кардан')}</button>
   </form>}
   <strong>{t('Итого','Ҳамагӣ')} · {money(data.units.reduce((sum,u)=>sum+u.price,0)-(data.discount||0))}</strong>
   <button className="block text-danger underline mt-3" disabled={busy} onClick={()=>run('cancel',{id:data.id})}>{t('Отменить бронь','Бекор кардани банд')}</button>
  </>}
  <button className="underline text-sm mt-4" disabled={busy} onClick={()=>run()}>{busy?t('Проверяем…','Санҷиш…'):t('Обновить статус','Нав кардани ҳолат')}</button>
 </section>
}

function Quantity({event,booking,t}){
 const [counts,change]=useState({})
 const units=event.tiers.flatMap(r=>Array.from({length:counts[r.id]||0},()=>({tier:r.id,price:r.price})))
 return <>
  {booking.inventory.map(item=>{
   const tier=event.tiers.find(r=>r.id===item.tier)
   if(!tier)return null
   const qty=counts[tier.id]||0
   const max=Math.min(item.remaining,10-units.length+qty)
   return <label key={tier.id} className="flex items-center justify-between flex-wrap py-3 gap-2">
    {tier.name} · {money(tier.price)}
    <select className="border rounded-xl p-2" aria-label={tier.name} value={qty} disabled={!max||booking.busy}
      onChange={e=>change({...counts,[tier.id]:Number(e.target.value)})}>
     {Array.from({length:max+1},(_,i)=><option key={i}>{i}</option>)}
    </select>
   </label>
  })}
  <p className="font-bold mb-3">{t('Итого','Ҳамагӣ')} · {money(units.reduce((sum,u)=>sum+u.price,0))}</p>
  <button className="primary-action disabled:opacity-50" disabled={booking.busy||!units.length} onClick={()=>booking.hold(units)}>{t('Забронировать','Банд кардан')}</button>
 </>
}

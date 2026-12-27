import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'
import {useLanguage} from '../lib/language.js'

export default function ActiveHolds(){
 const {lang}=useLanguage()
 const tj=lang==='tg'
 const [confirming,confirm]=useState(null)
 const [pending,setPending]=useState(false)
 const [message,report]=useState('')
 async function cancel(row){
  if(pending||!row.hold_id||row.end<=Date.now())return
  setPending(true)
  report('')
  try{
   const {data,error}=await supabase.rpc('ticket_hold',{
    event_arg:row.event_id,op:'cancel',args:{id:row.hold_id}
   })
   if(error||!data?.state)throw new Error()
   if(data.state==='ready'){
    setRows(old=>old.filter(item=>item.hold_id!==row.hold_id))
    report(tj?'Банд бекор шуд.':'Бронь отменена.')
   }else{
    report(tj?'Ҳолати банд тағйир ёфт.':'Статус брони изменился. Проверьте список.')
   }
  }catch{
   report(tj?'Бекоркунӣ тасдиқ нашуд.':'Отмену подтвердить не удалось. Проверьте список.')
  }finally{
   confirm(null)
   setPending(false)
   refresh(x=>x+1)
  }
 }
 const [rows,setRows]=useState([])
 const [now,tick]=useState(Date.now)
 const [failed,setFailed]=useState(false)
 const [retry,refresh]=useState(0)
 useEffect(()=>{
  let version=0
  async function load(){
   const request=++version,start=Date.now()
   try{
    const {data,error}=await supabase.rpc('my_ticket_holds')
    if(request!==version)return
    if(error||!Array.isArray(data))throw new Error()
    tick(Date.now())
    setRows(data.map(row=>({...row,end:start+(Date.parse(row.expires)-Date.parse(row.server_time))})))
    setFailed(false)
   }catch{
    if(request===version){setFailed(true);setRows([])}
   }
  }
  load()
  window.addEventListener('focus',load)
  window.addEventListener('pageshow',load)
  return ()=>{version++;window.removeEventListener('focus',load);window.removeEventListener('pageshow',load)}
 },[retry])
 useEffect(()=>{
  if(!rows.length)return
  const timer=setInterval(()=>{
   const time=Date.now()
   tick(time)
   if(rows.every(row=>row.end<=time))clearInterval(timer)
  },1000)
  return ()=>clearInterval(timer)
 },[rows])
 if(failed)return <button className="underline mb-4" onClick={()=>refresh(x=>x+1)}>
  {tj?'Бандҳоро дубора санҷед':'Не удалось загрузить брони. Повторить'}
 </button>
 const active=rows.filter(row=>row.end>now)
 if(!active.length&&!message)return null
 return <section className="mb-6 rounded-2xl border border-teal p-4">
  {message&&<p role="status">{message}</p>}
  {active.length>0&&<>
  <h2 className="font-bold">{tj?'Бандҳои фаъол':'Активные брони'}</h2>
  <p className="text-sm text-muted">{tj?'Банд барои ворид шудан ҳуқуқ намедиҳад.':'Бронь не даёт права на вход.'}</p>
  </>}
  {active.map(row=>{
   const seconds=Math.ceil((row.end-now)/1000)
   return <div key={row.event_id} className="mt-3 border-t border-border pt-3 break-words">
    <strong>{row.title}</strong>
    <p>{tj?'Чиптаҳо':'Билетов'} — {row.qty} · {row.subtotal.toLocaleString('ru-RU')} ₽</p>
    <p className="tabular-nums">{tj?'Вақти боқимонда':'Осталось'} {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</p>
    <Link className="underline text-teal" to={'/events/'+row.event_id}>{tj?'Дидани банд':'Открыть бронь'}</Link>
    {row.hold_id&&(confirming===row.hold_id?
     <div className="mt-3">
      <p>{tj?'Бандро бекор мекунед? Ҷойҳо озод мешаванд.':'Отменить бронь? Места освободятся.'}</p>
      <button className="py-3 mr-4" disabled={pending} onClick={()=>confirm(null)}>{tj?'Нигоҳ доштан':'Оставить бронь'}</button>
      <button className="text-danger underline py-3" disabled={pending} onClick={()=>cancel(row)}>{tj?'Бале, бекор кардан':'Да, отменить'}</button>
     </div>:
     <button className="block text-danger underline py-3" disabled={pending} onClick={()=>{report('');confirm(row.hold_id)}}>{tj?'Бекор кардани банд':'Отменить бронь'}</button>)}
   </div>
  })}
 </section>
}

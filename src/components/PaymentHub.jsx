import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'
import './PaymentHub.css'

const modes={off:'Отключено',sandbox:'Тест Jetūna',nethouse:'Nethouse.События',external:'Внешняя ссылка',yookassa:'ЮKassa · подготовка'}
const labels={configured:'Настройки сохранены',pending:'Ожидает оплаты',paid:'Оплачено',partial:'Часть билетов отменена',review:'Нужна сверка',free:'Бесплатно',failed:'Отказ',cancelled:'Отмена',expired:'Резерв истёк',refunded:'Тестовый возврат',refund_note:'Запись о возврате вручную'}
const tickets={pending:'Ожидает',valid:'Активен',cancelled:'Отменён',used:'Использован',expired:'Истёк',review:'Проверить'}
const fmt=n=>n.toLocaleString('ru-RU')+' ₽'
const date=s=>new Date(s).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})
const call=async(ev,cmd,args)=>{
 const {data,error}=await supabase.rpc('payment_hub',{ev,cmd,args})
 if(error||!data?.config||!Array.isArray(data.history))throw Error()
 return data
}
function Settings({config,send,busy}){
 const [provider,choose]=useState(config.provider)
 const [link,setLink]=useState(config.link||'')
 const [remote,setRemote]=useState(config.remote_id||'')
 const external=['external','nethouse'].includes(provider)
 let ok=true
 if(external&&(link||provider==='external')){
  try{
   const url=new URL(link)
   ok=url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash&&!url.search&&url.hostname.includes('.')&&
     (provider!=='nethouse'||/(^|\.)nethouse\.ru$/.test(url.hostname))
  }catch{ok=false}
 }
 const valid=ok&&(provider!=='nethouse'||/^[1-9]\d{0,14}$/.test(remote))
 return <form onSubmit={e=>{e.preventDefault();if(valid)send('save',{provider,link:external&&link?new URL(link).href:null,remote_id:remote})}}>
  <label>Способ оформления<select value={provider} onChange={e=>{choose(e.target.value);setLink('');setRemote('')}}>{Object.entries(modes).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></label>
  {provider==='nethouse'&&<label>Номер события Nethouse<input required inputMode="numeric" value={remote} onChange={e=>setRemote(e.target.value)}/></label>}
  {external&&<label>Публичная ссылка на форму {provider==='nethouse'?'(необязательно)':''}<input type="url" maxLength={1000} placeholder="https://…" value={link} onChange={e=>setLink(e.target.value.trim())}/></label>}
  {external&&<small>Только HTTPS без параметров, ключей и личных данных. Ссылка сохраняется как черновик.</small>}
  {!ok&&<p role="alert">Проверьте адрес и домен формы.</p>}
  {provider==='yookassa'&&<p>Только выбор провайдера. Магазин не подключён.</p>}
  <button disabled={busy||!valid}>Сохранить настройки</button>
 </form>
}

function Workspace({ev,admin,request}){
 const [data,set]=useState(null),[busy,wait]=useState(false),[error,fail]=useState('')
 const [qty,quantity]=useState(3)
 useEffect(()=>{
  let alive=true
  request(ev,'view',{}).then(d=>{if(alive)set(d)}).catch(()=>{if(alive)fail('Нет доступа или модуль ещё не установлен.')})
  return ()=>{alive=false}
 },[ev,request])
 const config=data?.config
 async function send(cmd,fields={}){
  if(busy)return
  wait(true);fail('')
  try{set(await request(ev,cmd,{...fields,version:config?.version??null}))}
  catch{fail('Изменение не сохранено. Проверьте настройки, права и остаток мест, затем обновите данные.')}
  finally{wait(false)}
 }
 const seen=new Set()
 return <>
  {error&&<p role="alert">{error}</p>}
  <button className="ph-alt" disabled={busy} onClick={()=>send('view')}>Обновить</button>
  {config&&<>
   <p><b>{modes[config.provider]}</b>{config.remote_id&&' · № '+config.remote_id}</p>
   {config.provider==='nethouse'&&<p>Последняя сверка · {config.checked_at?date(config.checked_at)+' МСК':'нет данных'}. Отмена билета сама по себе не подтверждает возврат денег.</p>}
   {admin&&<Settings key={config.version||'new'} config={config} send={send} busy={busy}/>}
   {admin&&config.provider==='sandbox'&&<div className="ph-box">
    <strong>Тестовая касса · 40 мест · 10 минут на оплату</strong>
    <p>Учебная цена 2 000 ₽. Тестовые билеты не действуют на входе.</p>
    <label>Количество<input type="number" min="1" max="40" value={qty} onChange={e=>quantity(e.target.value)}/></label>
    <button disabled={busy||!Number.isInteger(+qty)||qty<1||qty>40} onClick={()=>send('reserve',{qty:+qty})}>Резерв · {fmt((+qty||0)*2000)}</button>
   </div>}
   <h3>Журнал · последние 100 изменений</h3>
   {!data.history.length&&<p>Пока нет операций</p>}
   {data.history.map(row=>{
    const current=row.version===config.version&&!seen.has(row.ref)
    seen.add(row.ref)
    const act=(cmd,extra)=>send(cmd,{seq:row.seq,ref:row.ref,...extra})
    return <article key={row.seq}>
     <small>{date(row.recorded_at)} МСК · {modes[row.provider]} {row.ref!=='settings'&&'· № '+row.ref.slice(0,16)}</small>
     <p><strong>{labels[row.kind]}</strong>{row.kind!=='configured'&&' · '+fmt(row.rub)} {row.qty>0&&' · '+row.qty+' шт.'}</p>
     {row.tickets.filter(t=>t.id).map(t=><small key={t.id}>№ {t.id.slice(-10)} · {tickets[t.state]} </small>)}
     {current&&admin&&row.provider==='sandbox'&&row.kind==='pending'&&<>
      <button disabled={busy} onClick={()=>act('pay')}>Тестовая оплата</button>
      <button className="ph-alt" disabled={busy} onClick={()=>act('fail')}>Отказ</button></>}
     {current&&admin&&row.provider==='sandbox'&&row.kind==='paid'&&<button disabled={busy} onClick={()=>act('refund')}>Тестовый возврат</button>}
     {current&&admin&&row.provider==='nethouse'&&['partial','cancelled'].includes(row.kind)&&row.rub>0&&
      !data.history.some(h=>h.kind==='refund_note'&&h.tickets[0]===row.seq)&&<form onSubmit={e=>{e.preventDefault();act('note_refund',{rub:Number(e.currentTarget.elements.amount.value)})}}>
       <label>Сумма уже проведённого возврата, ₽<input name="amount" type="number" required min="1" max={row.rub}/></label>
       <button disabled={busy}>Записать без перевода денег</button></form>}
    </article>
   })}
  </>}
 </>
}
export default function PaymentHub({events,admin=false,request=call,preview=false}){
 const [selected,select]=useState(''),[open,toggle]=useState(preview)
 const ev=events.find(e=>e.id===selected)?.id||events[0]?.id
 return <details open={open} className="ph" onToggle={e=>toggle(e.currentTarget.open)}>
  <summary>Платежи Jetūna · тестовый режим</summary>
  <p>Продажи закрыты. Модуль не списывает деньги и не меняет реальные билеты.</p>
  {open&&ev&&<><label>Мероприятие<select value={ev} onChange={e=>select(e.target.value)}>{events.map(e=><option key={e.id} value={e.id}>{e.title} · {e.event_date}</option>)}</select></label>
   <Workspace key={ev} ev={ev} admin={admin} request={request}/></>}
  {!ev&&<p>Нет доступных событий</p>}
 </details>
}

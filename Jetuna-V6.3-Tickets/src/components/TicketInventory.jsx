import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

function Editor({tier,event,busy,run,cancel}){
 const submit=e=>{
  e.preventDefault()
  const values=Object.fromEntries(new FormData(e.currentTarget))
  run(tier.id?'update':'create',{...values,id:tier.id},'Сохранить тариф «'+values.name+'» за '+values.price+' ₽?')
 }
 return <form className="culture-form" onSubmit={submit}>
  <h3>{tier.id?'Изменить тариф':'Новый тариф'}</h3>
  <label>Название тарифа<input name="name" required maxLength={60} defaultValue={tier.name} placeholder="Например, VIP"/></label>
  <div className="workspace-filters">
   <label>Цена, ₽<input type="number" name="price" required min={1} max={1000000} defaultValue={tier.price}/></label>
   <label>Мест<input type="number" name="capacity" required min={0} max={1000000} defaultValue={tier.capacity}/></label>
   <label>На покупателя<input type="number" name="limit" min={1} max={1000} defaultValue={tier.per_buyer} placeholder="Без лимита"/></label>
  </div>
  <div className="workspace-filters">
   <label>Начало, МСК<input type="datetime-local" name="start" defaultValue={tier.start} max={event.event_date+'T23:59'}/></label>
   <label>Окончание, МСК<input type="datetime-local" name="end" defaultValue={tier.end} max={event.event_date+'T23:59'}/></label>
  </div>
  <div className="flex flex-wrap gap-2"><button disabled={busy} className="primary-action">{tier.id?'Сохранить тариф':'Добавить тариф'}</button>
  {tier.id&&<button type="button" className="secondary-action" disabled={busy} onClick={cancel}>Отмена</button>}</div>
 </form>
}

export default function TicketInventory({event,busy,save}){
 const [rows,setRows]=useState(null),[edit,setEdit]=useState(null),[archive,setArchive]=useState(false)
 useEffect(()=>{
  let active=true
  supabase.rpc('ticket_inventory',{op:'list',args:{event:event.id}}).then(({data,error})=>{
   if(active)setRows(error||!Array.isArray(data)?false:data)
  }).catch(()=>{if(active)setRows(false)})
  return ()=>{active=false}
 },[event.id,event.moderation_revision])
 if(rows===null)return <p role="status">Загружаем тарифы…</p>
 if(!rows)return <p role="alert">Тарифы недоступны. Обновите данные.</p>
 const current=rows.filter(t=>!t.archived), visible=rows.filter(t=>t.archived===archive)
 const sum=key=>current.reduce((s,t)=>s+t[key],0)
 const run=(op,args,message)=>save(op,{...args,event:event.id,revision:event.moderation_revision},message,true)
 return <section aria-label="Билетные тарифы" className="mt-4">
  <div className="workspace-metrics">{[['Мест',sum('capacity')],['Продано',sum('sold')],['Остаток',current.reduce((s,t)=>s+Math.max(0,t.capacity-t.sold),0)]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v.toLocaleString('ru-RU')}</strong></div>)}</div>
  <p className="my-4">Продажи закрыты. Период и лимит сохраняются для будущего запуска.</p>
  <div className="workspace-period">{['Тарифы','Архив'].map((name,i)=><button key={name} disabled={busy} aria-pressed={archive===!!i} onClick={()=>{setArchive(!!i);setEdit(null)}}>{name} · {i?rows.length-current.length:current.length}</button>)}</div>
  {!visible.length&&<p className="my-4">{archive?'Архив пуст':'Тарифов пока нет'}</p>}
  {visible.map(t=>edit===t.id?<Editor key={t.id} tier={t} event={event} run={run} busy={busy} cancel={()=>setEdit(null)}/>:<div key={t.id} className="workspace-heading py-4 border-b border-stone-200">
   <div className="min-w-0 break-words"><strong>{t.name}</strong><p>{t.price.toLocaleString('ru-RU')} ₽ · {t.sold} из {t.capacity} продано · Лимит {t.per_buyer||'не задан'}</p>
   {(t.start||t.end)&&<p>{t.start?.replace('T',' ')||'Без начала'} — {t.end?.replace('T',' ')||'Без окончания'} МСК</p>}</div>
   {t.locked?<p>Защищён историей заказов</p>:<div className="flex flex-wrap gap-2">
    {!archive&&<button className="secondary-action" disabled={busy} onClick={()=>setEdit(t.id)}>Изменить</button>}
    <button className="inline-action" disabled={busy} onClick={()=>run(archive?'restore':'archive',{id:t.id},(archive?'Вернуть в афишу':'Скрыть из афиши')+' тариф «'+t.name+'»?')}>{archive?'Восстановить':'В архив'}</button></div>}
  </div>)}
  {!archive&&!edit&&<Editor tier={{}} event={event} run={run} busy={busy}/>}
 </section>
}

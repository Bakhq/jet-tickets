import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

const table='event_outreach_drafts'
export default function OutreachDrafts({events}){
 const [id,select]=useState('')
 if(!events.length)return null
 const selected=events.find(e=>e.eventId===id)
 return <details className="bg-white border border-border rounded-2xl p-5 mb-6">
  <summary className="font-bold cursor-pointer">Промокоды и приглашённые гости</summary>
  <p className="text-sm text-muted my-3">Черновики видны только вам. Скидки не применяются, приглашения не отправляются, места не резервируются.</p>
  <label className="block">Выберите событие
   <select className="w-full border rounded-xl p-3" value={selected?id:''} onChange={e=>select(e.target.value)}>
    <option value="">Выбрать…</option>
    {events.map(e=><option key={e.eventId} value={e.eventId}>{e.title} · {e.rawDate}</option>)}
   </select>
  </label>
  {selected&&<DraftList key={id} id={id}/>}
 </details>
}

function DraftList({id}){
 const [rows,setRows]=useState(null),[notice,report]=useState(''),[busy,lock]=useState(false)
 const [guest,toggle]=useState(false),[search,filter]=useState(''),[retry,reload]=useState(0)
 useEffect(()=>{
   let active=true
   supabase.from(table).select('id,label,kind,amount').eq('event_id',id).order('created_at',{ascending:false}).limit(501)
    .then(({data,error})=>{if(active)setRows(error?false:data)})
   return ()=>{active=false}
 },[id,retry])
 if(rows===null)return <p role="status">Загрузка…</p>
 if(!rows)return <button className="secondary-action" onClick={()=>reload(retry+1)}>Ошибка загрузки. Повторить</button>
 const list=rows.filter(r=>(r.kind==='guest')===guest)
 async function save(e){
   e.preventDefault()
   if(busy)return
   const form=e.currentTarget,fields=new FormData(form)
   const name=fields.get('label').trim()
   const label=guest?name:name.toUpperCase()
   const kind=guest?'guest':fields.get('kind')
   const amount=guest?null:Number(fields.get('amount'))
   if(!label||(!guest&&!/^[A-Z0-9_-]{3,30}$/.test(label)))return report('Проверьте имя или код. Для кода используйте от 3 до 30 латинских букв, цифры, дефис или подчёркивание.')
   if(!guest&&(!Number.isInteger(amount)||amount<1||amount>(kind==='percent'?100:1000000)))return report('Укажите целую скидку от 1 до 100 % или до 1 000 000 ₽.')
   lock(true)
   try{
    const {data,error}=await supabase.from(table).insert({event_id:id,label,kind,amount}).select('id,label,kind,amount').single()
    if(error)throw error
    setRows([data,...rows]);form.reset();report('Черновик сохранён.')
   }catch(err){report(err.code==='23505'?'Такой промокод уже есть.':'Не удалось сохранить. Обновите список перед повтором.')}
   finally{lock(false)}
 }
 async function remove(row){
   if(busy||!window.confirm('Удалить черновик «'+row.label+'»?'))return
   lock(true)
   try{
    const {error}=await supabase.from(table).delete().eq('event_id',id).eq('id',row.id).select('id').single()
    if(error)throw error
    setRows(rows.filter(r=>r.id!==row.id));report('Черновик удалён.')
   }catch{report('Не удалось удалить черновик.')}
   finally{lock(false)}
 }
 return <div className="mt-4">
  <div className="flex flex-wrap gap-2">{['Промокоды','Список гостей'].map((title,i)=>
   <button key={title} disabled={busy} aria-pressed={guest===!!i} className={guest===!!i?'primary-action':'secondary-action'}
    onClick={()=>{toggle(!!i);filter('');report('')}}>{title}</button>)}</div>
  <form key={String(guest)} onSubmit={save} className="culture-form my-4">
   <fieldset disabled={busy} className="min-w-0 grid gap-3 sm:grid-cols-2">
    <label>{guest?'Имя гостя':'Промокод'}<input name="label" required maxLength={guest?80:30} placeholder={guest?'Имя и фамилия':'JETUNA10'}/></label>
    {!guest&&<><label>Размер скидки<input name="amount" type="number" min="1" max="1000000" required/></label>
     <label>Единица скидки<select name="kind"><option value="percent">Проценты</option><option value="rub">Рубли</option></select></label></>}
    <button className="primary-action">{guest?'Добавить гостя':'Сохранить промокод'}</button>
   </fieldset>
  </form>
  <div role="status">{notice}</div>
  {rows.length>500&&<p>Показаны только последние 501 записи.</p>}
  <label>Поиск ({list.length})<input className="border rounded-xl w-full p-3" value={search} onChange={e=>filter(e.target.value)}/></label>
  {list.filter(r=>r.label.toLowerCase().includes(search.trim().toLowerCase())).map(r=>
   <div key={r.id} className="flex justify-between gap-2 border-b py-3">
    <span className="break-all">{r.label}{!guest&&' · '+r.amount+(r.kind==='percent'?' %':' ₽')}</span>
    <button disabled={busy} className="text-danger" onClick={()=>remove(r)}>Удалить</button>
   </div>)}
 </div>
}

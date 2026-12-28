import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'

const reasons={details:'Ошибка в афише',spam:'Спам',fraud:'Подозрение на обман',other:'Другое'}
const stages={open:'Новые',review:'В работе',resolved:'Решённые',dismissed:'Отклонённые'}
async function call(op,args={}){
 const {data,error}=await supabase.rpc('admin_safety',{op,args})
 if(error||!data)throw error||Error()
 return data
}
export function ReportEvent({event}){
 const [busy,lock]=useState(false),[note,say]=useState(''),[done,finish]=useState(false)
 async function submit(e){
  e.preventDefault()
  const args=Object.fromEntries(new FormData(e.currentTarget))
  if(args.body.trim().length<10)return say('Опишите проблему хотя бы в 10 символах.')
  lock(true)
  try{
   const r=await call('report',{...args,event})
   if(!r.saved&&!r.duplicate&&!r.limited)throw Error()
   finish(true)
   say(r.saved?'Жалоба передана модераторам.':r.duplicate?'Ваша жалоба уже в очереди.':'Достигнут лимит в пять жалоб за сутки.')
  }catch{say('Не удалось отправить жалобу. Повторите попытку.')}finally{lock(false)}
 }
 return <details className="my-5 text-sm">
  <summary className="cursor-pointer underline">Пожаловаться на афишу</summary>
  {!done&&<form onSubmit={submit} className="grid gap-3 mt-4 max-w-xl">
   <label className="workspace-field">Причина жалобы<select name="category">{Object.entries(reasons).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></label>
   <label>Описание проблемы<textarea className="block p-3 border rounded-xl w-full" name="body" minLength={10} maxLength={1000} required placeholder="Без телефонов, паролей и платёжных данных"/></label>
   <button className="secondary-action" disabled={busy}>Отправить жалобу</button>
  </form>}
  <p role="status">{note}</p>
 </details>
}
export function SafetyPanel({health,refresh}){
 const [state,select]=useState('open'),[page,move]=useState(0),[tick,retry]=useState(0)
 const [data,set]=useState(null),[note,say]=useState(''),[busy,lock]=useState(false)
 useEffect(()=>{
  let live=true
  set(null)
  call(health?'health':'queue',{state,page}).then(r=>{
   if(live)set((health?r.time:Array.isArray(r.rows))?r:false)
  }).catch(()=>{if(live)set(false)})
  return ()=>{live=false}
 },[state,page,tick,health])
 async function decide(id,next,reason){
  lock(true);say('')
  try{
   const result=await call('decide',{id,previous:state,state:next,reason})
   if(!result.saved)throw Error()
   refresh()
  }catch(e){say(e?.code==='40001'?'Заявка уже изменена. Обновите список.':'Решение не сохранено. Проверьте права и текст решения.')}
  finally{lock(false)}
 }
 return <div className="grid gap-4">
  <div className="workspace-heading"><h3>{health?'Проверка сервисов':'Жалобы на афиши'}</h3>
   <button className="inline-action" disabled={busy} onClick={()=>{say('');retry(tick+1)}}>Проверить заново</button>
  </div>
  {note&&<p role="alert">{note}</p>}
  {!health&&<label className="workspace-field">Статус жалобы<select disabled={busy} value={state} onChange={e=>{select(e.target.value);move(0);say('')}}>
   {Object.entries(stages).map(([v,s])=><option key={v} value={v}>{s} · {data?.counts?.[v]||0}</option>)}
  </select></label>}
  {data===null?<p>Проверяем…</p>:!data?<p role="alert">Данные недоступны. Проверьте двухфакторный вход и повторите попытку.</p>:health?<>
   <p>Проверено {new Date(data.time).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</p>
   <div className="platform-metrics">{Object.entries({users:'Профили',organizers:'Организаторы',reports:'Открытые жалобы',scheduled:'В расписании',late:'Задержаны более 2 минут'}).map(([k,label])=><div key={k}><span>{label}</span><strong>{data[k]}</strong></div>)}</div>
   {Object.entries({moderation:'Модерация включена',orders:'Прямая запись заказов заблокирована',scheduler:'Планировщик успешно запускался за 5 минут',rls:'Построчная защита пяти основных таблиц включена'}).map(([k,label])=>
    <div key={k} className="workspace-heading"><span>{label}</span><strong className={data[k]?'text-teal-deep':'text-danger'}>{data[k]?'Да':'Требует проверки'}</strong></div>)}
  </>:<>
   <p>Решение по жалобе не меняет статус афиши. Изменения афиши проходят отдельную модерацию.</p>
   {!data.rows.length&&<p>В этой очереди жалоб нет.</p>}
   {data.rows.map(r=><article key={r.id} className="border rounded-xl p-4 grid gap-3 break-words min-w-0">
    <strong>{reasons[r.category]} · {r.title}</strong>
    <p className="text-sm">{new Date(r.created_at).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК · № {r.id.slice(-8)}</p>
    <p className="whitespace-pre-wrap">{r.body}</p>
    {r.slug&&<Link className="inline-action" to={'/events/'+encodeURIComponent(r.slug)}>Открыть афишу ↗</Link>}
    {r.decision?<p>Решение · {r.decision}</p>:r.conflict?<p>Требуется другой администратор.</p>:r.state==='open'?
     <button className="secondary-action" disabled={busy} onClick={()=>decide(r.id,'review')}>Взять в работу</button>:
     <form className="grid gap-3" onSubmit={e=>{
      e.preventDefault()
      const reason=new FormData(e.currentTarget).get('reason').trim()
      if(reason.length<5)return say('Уточните причину решения.')
      decide(r.id,e.nativeEvent.submitter.value,reason)
     }}>
      <label>Обоснование решения<textarea className="w-full border rounded-xl block p-3" required minLength={5} maxLength={500} name="reason"/></label>
      <button disabled={busy} className="primary-action" value="resolved">Отметить решённой</button>
      <button disabled={busy} className="secondary-action" value="dismissed">Отклонить жалобу</button>
     </form>}
   </article>)}
   {page>0&&<button disabled={busy} onClick={()=>move(page-1)}>Назад</button>}
   {(page+1)*25<data.counts?.[state]&&<button disabled={busy} onClick={()=>move(page+1)}>Далее</button>}
  </>}
 </div>
}

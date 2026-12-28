import {useState} from 'react'
import {crm} from './VisitorConsent.jsx'
import {workbook} from '../lib/workbook.mjs'

const visits=m=>m.history.filter(h=>h.kind==='checkin').length
const kind=h=>h.kind==='checkin'?'Отметка входа':'Регистрация'
const segments=[
 ['Все гости',()=>true],
 ['Постоянные',m=>visits(m)>=2],
 ['Один визит',m=>visits(m)===1],
 ['Без отметок входа',m=>!visits(m)],
 ['Можно пригласить',m=>m.invite]
]
export default function VisitorCRM(){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[note,setNote]=useState('')
 const [query,search]=useState(''),[segment,filter]=useState(0),[event,choose]=useState('')
 const match=m=>segments[segment][1](m)&&m.name.toLowerCase().includes(query.trim().toLowerCase())
 const members=data?.members.filter(match)||[]
 const target=data?.events.find(e=>e.id===event)
 async function run(op,args){
  setBusy(true);setNote('')
  try{
   if(op==='export'){
    const rows=(await crm(op)).members.filter(match)
    if(!rows.length){setNote('Нет гостей с разрешением на выгрузку в выбранной группе.');return}
    const file=workbook([
     ['Гости',[['Псевдоним','Номер в отчёте','События с входом'],...rows.map((m,i)=>[m.name,i+1,visits(m)])]],
     ['История',[['Псевдоним','Номер в отчёте','Событие','Дата события','Тип'],...rows.flatMap((m,i)=>m.history.map(h=>[m.name,i+1,h.title,h.day,kind(h)]))]]
    ])
    const a=document.createElement('a')
    a.href=URL.createObjectURL(file);a.download='Jetuna-guests.xlsx';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    setNote('Гостей в выгрузке · '+rows.length)
    return
   }
   if(op==='invite')await crm(op,args)
   const result=await crm('list')
   if(!Array.isArray(result.members)||!Array.isArray(result.events))throw Error()
   setData(result)
   if(op==='invite')setNote('Приглашение доступно в личном кабинете гостя.')
  }catch{setData(null);setNote('Не удалось проверить доступ. Обновите список.')}
  finally{setBusy(false)}
 }
 return <section className="workspace-chart my-5 grid gap-4 min-w-0" aria-label="База гостей">
  <div className="workspace-heading"><h2>База гостей</h2><button className="primary-action" disabled={busy} onClick={()=>run('list')}>{busy?'Загрузка…':data?'Обновить базу':'Открыть базу гостей'}</button></div>
  <p>Гости подключаются на вашей публичной странице. Постоянными считаются гости с отметками по оплаченным заказам на двух и более событиях. Одна отметка может относиться ко всему заказу.</p>
  <p role="status">{note}</p>
  {data&&<>
   <div className="grid gap-3 md:grid-cols-2">
    <label className="workspace-field">Поиск по псевдониму<input value={query} onChange={e=>search(e.target.value)}/></label>
    <label className="workspace-field">Группа гостей<select value={segment} onChange={e=>filter(Number(e.target.value))}>{segments.map(([name,test],i)=><option key={i} value={i}>{name} · {data.members.filter(test).length}</option>)}</select></label>
   </div>
   <div className="workspace-heading"><span>Найдено · {members.length}</span><button className="secondary-action" disabled={busy||!members.some(m=>m.excel)} onClick={()=>run('export')}>Excel · только с согласия</button></div>
   <label className="workspace-field">Событие для личного приглашения<select value={target?.id||''} onChange={e=>choose(e.target.value)}><option value="">Выберите опубликованную афишу</option>{data.events.map(e=><option key={e.id} value={e.id}>{e.title} · {e.day}</option>)}</select></label>
   <p>Кнопка «Пригласить» сразу добавит афишу в уведомления гостя. Она не выдаёт билет и не резервирует место.</p>
   {!members.length&&<p>{data.members.length?'Нет совпадений.':'Пока никто не дал согласие.'}</p>}
   {members.map(m=><article key={m.id} className="border rounded-xl p-4 min-w-0 break-words">
    <div className="workspace-heading"><div><strong>{m.name}</strong><p>Событий с входом · {visits(m)}{visits(m)>=2?' · Постоянный гость':''}</p></div>
     {m.invite?<button className="secondary-action" disabled={busy||!target||m.sent.includes(event)} onClick={()=>run('invite',{member:m.id,event})}>{target&&m.sent.includes(event)?'Уже приглашён':'Пригласить'}</button>:<span>Без приглашений</span>}
    </div>
    <details className="mt-2"><summary className="cursor-pointer">История · {m.history.length}</summary>{m.history.map((h,i)=><p key={i}>{h.day} · {h.title} · {kind(h)}</p>)}</details>
   </article>)}
  </>}
 </section>
}

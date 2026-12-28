import {SafetyPanel} from './Safety.jsx'
import TicketInventory from './TicketInventory.jsx'
import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

const sections=['Мероприятия','Тарифы и места','Пользователи','Главная','Журнал','Жалобы','Сервисы']
const labels={report_review:'Жалоба в работе',report_resolved:'Жалоба решена',report_dismissed:'Жалоба отклонена',approved:'Афиша одобрена',rejected:'Афиша отклонена',scheduled:'Публикация запланирована',create:'Создан тариф',update:'Изменён тариф',archive:'В архив',restore:'Восстановлен тариф',edit:'На модерацию',tier:'Новый тариф',capacity:'Количество мест',role:'Роль',home:'Главная'}
const roleName=r=>r==='organizer'?'Организатор':'Зритель'
const personName=p=>p.name||'Профиль '+p.id.slice(-8)
async function request(op,args={}){
 const {data,error}=await supabase.rpc('admin_pro',{op,args})
 if(error)throw error
 return data
}

export default function AdminPro({events,busy,setBusy,refresh,revision}){
 const [role,pick]=useState("all"),[logQuery,findLog]=useState("")
 const [tab,select]=useState(0),[id,choose]=useState(''),[search,filter]=useState('')
 const [data,load]=useState(null),[notice,report]=useState(''),[failed,fail]=useState(false)
 useEffect(()=>{
  let active=true
  load(null)
  request('overview').then(result=>{if(active&&result?.home)load(result);else if(active)load(false)}).catch(()=>{if(active)load(false)})
  return ()=>{active=false}
 },[revision])
 const event=events.find(e=>e.id===id)||events[0]
 const context={event:event?.id,revision:event?.moderation_revision}
 async function save(op,args,message,inventory=false){
  if(busy||!window.confirm(message))return
  setBusy(true);report('')
  try{
   const result=inventory?await supabase.rpc('ticket_inventory',{op,args}).then(({data,error})=>{if(error)throw error;return data}):await request(op,args)
   if(!result?.saved)throw Error()
   fail(false);report(op==='edit'?'Правки отправлены на модерацию.':'Изменения сохранены.')
   refresh()
  }catch(error){
   fail(true);report(({40001:'Данные изменились. Обновите список.',55000:'Тариф с историей заказов защищён.',22023:'Проверьте значения и уникальность названия тарифа.'})[error.code]||'Сохранить не удалось. Проверьте права и обновите данные.')
  }finally{setBusy(false)}
 }
 const form=(op,extra,message)=>e=>{
  e.preventDefault()
  save(op,{...extra,...Object.fromEntries(new FormData(e.currentTarget))},message)
 }
 return <section className="workspace-analytics mt-8" aria-label="Администрирование">
  <div className="workspace-heading"><div className="workspace-period">{sections.map((s,i)=><button key={s} disabled={busy} aria-pressed={tab===i} onClick={()=>{select(i);report('')}}>{s}</button>)}</div>
   <button className="inline-action" disabled={busy} onClick={()=>{report('');refresh()}}>Обновить данные</button></div>
  {notice&&<p role={failed?'alert':'status'}>{notice}</p>}
  {data===null?<p>Загрузка…</p>:!data?<p role="alert">Расширенные настройки недоступны. Остальные разделы работают отдельно.</p>:
  <div className="workspace-chart min-w-0" key={tab}>
   {tab<2&&(event?<><label className="workspace-field">Выберите событие<select value={event.id} disabled={busy} onChange={e=>{choose(e.target.value);report('')}}>{events.map(x=><option key={x.id} value={x.id}>{x.title} · {x.event_date} · {x.status==='active'?'Опубликовано':'На модерации'}</option>)}</select></label>
    <div key={event.id+':'+event.moderation_revision}>
     {tab===0?<form className="culture-form" onSubmit={form('edit',context,'Сохранить правки и отправить на модерацию? Опубликованная афиша исчезнет до одобрения.')}>
      <label>Название<input name="title" defaultValue={event.title} required maxLength={160}/></label>
      <label>Город<input name="city" defaultValue={event.city} required maxLength={100}/></label>
      <p>До повторного одобрения событие будет скрыто из афиши.</p>
      <button disabled={busy} className="primary-action">Отправить правки на модерацию</button>
     </form>:event.free_registration_enabled?<p>Участие бесплатное.</p>:<TicketInventory event={event} busy={busy} save={save}/>}
    </div></>:<p>Предстоящих событий нет.</p>)}
   {tab===2&&<><label className="workspace-field">Поиск по имени или ID<input value={search} onChange={e=>filter(e.target.value)}/></label>
    <label className="workspace-field">Роль профиля<select value={role} onChange={e=>pick(e.target.value)}><option value="all">Все профили</option><option value="buyer">Зрители</option><option value="organizer">Организаторы</option><option value="admin">Администраторы</option></select></label>
    {data.people.filter(p=>role==="all"||(p.admin?"admin":p.role)===role).filter(p=>(personName(p)+' '+p.id).toLowerCase().includes(search.trim().toLowerCase())).map(p=><div className="workspace-heading py-3 border-b border-stone-200" key={p.id}>
     <div><strong>{personName(p)}</strong><p>{p.admin?'Администратор':roleName(p.role)} · {p.id.slice(-8)}</p></div>
     {!p.admin&&<button className="secondary-action" disabled={busy} onClick={()=>save('role',{id:p.id,previous:p.role,role:p.role==='buyer'?'organizer':'buyer'},'Изменить права пользователя «'+personName(p)+'»? '+(p.role==='buyer'?'Откроется кабинет организатора.':'Доступ к кабинету организатора будет закрыт.'))}>{p.role==='buyer'?'Назначить организатором':'Вернуть роль зрителя'}</button>}
    </div>)}</>}
   {tab===3&&<form className="culture-form" onSubmit={form('home',{revision:data.home.revision},'Опубликовать изменения на главной странице?')}>
    <label>Текст под заголовком<textarea name="intro" maxLength={140} defaultValue={data.home.intro} placeholder="Оставьте пустым для исходного текста"/></label>
    <label>Первое событие в афише<select name="featured" defaultValue={data.home.featured||''}><option value="">По дате</option>{events.filter(e=>e.status==='active').map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
    <button className="primary-action" disabled={busy}>Сохранить главную</button>
   </form>}
   {tab>=5&&<SafetyPanel health={tab===6} refresh={refresh}/>}
   {tab===4&&<label className="workspace-field">Поиск по последним 50 действиям<input value={logQuery} onChange={e=>findLog(e.target.value)} placeholder="Действие, объект или администратор"/></label>}
   {tab===4&&(data.log.length?data.log.filter(x=>[labels[x.action],x.target,x.actor,data.people.find(p=>p.id===x.actor)?.name].join(" ").toLowerCase().includes(logQuery.trim().toLowerCase())).map(x=><div key={x.seq} className="py-3 border-b border-stone-200"><strong>{labels[x.action]||x.action} · {x.target}</strong><p>{new Date(x.happened_at).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК · {data.people.find(p=>p.id===x.actor)?.name||x.actor.slice(-8)}</p></div>):<p>Изменений в этом разделе пока нет.</p>)}
  </div>}
 </section>
}

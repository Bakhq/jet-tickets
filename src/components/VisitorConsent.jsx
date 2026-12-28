import {useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'

export async function crm(op,args={}){
 const {data,error}=await supabase.rpc('audience_crm',{op,args})
 if(error||data==null)throw Error()
 return data
}

export default function VisitorConsent({owner}){
 const [rows,setRows]=useState(null),[busy,setBusy]=useState(false),[note,setNote]=useState('')
 async function update(op,args){
  setBusy(true);setNote('')
  try{
   if(op!=='mine')await crm(op,args)
   const result=await crm('mine',owner?{owner}:{})
   if(!Array.isArray(result))throw Error()
   setRows(result)
   setNote(op==='leave'?'Согласие отозвано.':op==='agree'?'Настройки сохранены.':'')
  }catch{setNote('Не удалось проверить настройки. Обновите список.')}
  finally{setBusy(false)}
 }
 return <div className="my-5 rounded-2xl bg-white border border-border p-5">
  <h3 className="font-bold mb-2">{owner?'Стать гостем организатора':'Личные приглашения и согласия'}</h3>
  <button className="inline-action" disabled={busy} onClick={()=>update('mine')}>{busy?'Загрузка…':rows?'Обновить список':owner?'Настроить согласие':'Открыть приглашения'}</button>
  <p role="status">{note}</p>
  {rows&&!owner&&!rows.length&&<p>Пока нет согласий. Подключить приглашения можно на странице организатора.</p>}
  {rows&&(owner&&!rows.length?[{owner}]:rows).map(r=><form key={JSON.stringify(r)} className="mt-4 grid gap-3 text-sm break-words" onSubmit={e=>{
    e.preventDefault()
    const f=new FormData(e.currentTarget)
    update('agree',{owner:r.owner,name:f.get('nickname').trim(),invite:f.has('invite'),excel:f.has('excel')})
   }}>
   {!owner&&<h4 className="font-bold">{r.organizer?<Link to={'/organizers/'+r.owner}>{r.organizer}</Link>:'Страница недоступна · '+r.owner.slice(0,8)}</h4>}
   {r.events?.map(e=><Link className="rounded-xl bg-teal/10 p-3 font-semibold" key={e.slug} to={'/events/'+encodeURIComponent(e.slug)}>Вас приглашают · {e.title} · {e.day} ↗</Link>)}
   {r.events?.length>0&&<p>Приглашение не заменяет билет или регистрацию.</p>}
   {(owner||r.organizer)&&<>
    <label>Псевдоним для организатора<input required name="nickname" maxLength={60} pattern=".*\S.*" defaultValue={r.name} className="block border p-3 rounded-xl w-full"/></label>
    <label><input type="checkbox" required/> Разрешаю этому организатору видеть мой псевдоним, прошлые и будущие регистрации и отметки входа по моим оплаченным заказам на его события.</label>
    <label><input name="invite" type="checkbox" defaultChecked={r.invite}/> Получать приглашения в личном кабинете</label>
    <label><input name="excel" type="checkbox" defaultChecked={r.excel}/> Разрешаю выгружать псевдоним и эту историю в Excel</label>
    <button className="primary-action" disabled={busy}>Сохранить согласие</button>
   </>}
   {r.name&&<button type="button" className="secondary-action" disabled={busy} onClick={()=>update('leave',{owner:r.owner})}>Отозвать согласие</button>}
   <p>Отзыв удалит карточку и приглашения. Билеты, регистрации и ранее скачанные файлы сохранятся. Управление доступно в разделе «Уведомления».</p>
  </form>)}
 </div>
}

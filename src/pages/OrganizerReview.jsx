import {useEffect,useState} from 'react'
import OrganizerShell from '../components/OrganizerShell.jsx'
import {useAuth} from '../context/AuthContext.jsx'
import {listReviews,submitReview} from '../lib/culture.js'
const LABELS={pending:'На рассмотрении',approved:'Одобрено',rejected:'Отклонено'}
export default function OrganizerReview(){
 const {user}=useAuth(),[rows,setRows]=useState(null),[name,setName]=useState(''),[description,setDescription]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{let active=true;setRows(null);if(!user?.id)return;listReviews(user.id).then(r=>{if(active)setRows(r)}).catch(()=>{if(active)setError('Не удалось загрузить заявки.')});return()=>{active=false}},[user?.id,retry])
 async function send(e){e.preventDefault();setBusy(true);setError('');try{await submitReview(name,description);setName('');setDescription('');setRetry(x=>x+1)}catch{setError('Не удалось отправить заявку. Возможно, уже есть заявка на рассмотрении.')}finally{setBusy(false)}}
 return <OrganizerShell active="review"><div className="culture-admin"><h1>Проверка организатора</h1><p>Расскажите о своей команде и опыте. Администрация рассмотрит заявку. Это не включает продажу билетов и не публикует событие автоматически.</p>{error&&<p role="alert">{error} <button className="inline-action" onClick={()=>{setError('');setRetry(n=>n+1)}}>Обновить</button></p>}
 {rows===null?<p role="status">Загрузка…</p>:<>{rows.some(r=>r.status==='pending')?<div className="events-empty"><h3>Заявка на рассмотрении</h3></div>:<form className="culture-form" onSubmit={send}><label>Публичное название команды<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label>О команде и публичных мероприятиях<textarea required minLength={10} maxLength={1500} rows={5} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Не указывайте документы, телефоны или другие личные данные."/></label><button className="primary-action" disabled={busy}>{busy?'Отправляем…':'Отправить на проверку'}</button></form>}
 <h2>История заявок</h2>{rows.length?rows.map(r=><article className="review-row" key={r.id}><strong>{r.public_name}</strong><p>{LABELS[r.status]} · {new Date(r.created_at).toLocaleDateString('ru-RU')}</p><p className="whitespace-pre-wrap">{r.description}</p></article>):<p>Заявок ещё нет.</p>}</>}</div></OrganizerShell>
}

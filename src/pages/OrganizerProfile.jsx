import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import OrganizerShell from '../components/OrganizerShell.jsx'
import {useAuth} from '../context/AuthContext.jsx'
import {getOrganizerProfile,saveOrganizerProfile} from '../lib/community.js'
const EMPTY={display_name:'',bio:'',city:'',published:false}
export default function OrganizerProfile(){
 const {user}=useAuth()
 const [form,setForm]=useState(null),[exists,setExists]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[retry,setRetry]=useState(0)
 useEffect(()=>{if(!user)return;let active=true;setForm(null);setError('');setNotice('');getOrganizerProfile(user.id,true).then(p=>{if(active){setExists(!!p);setForm(p||EMPTY)}}).catch(()=>{if(active)setError('Не удалось загрузить страницу. Попробуйте ещё раз.')});return()=>{active=false}},[user?.id,retry])
 function change(key,value){setForm(f=>({...f,[key]:value}));setNotice('')}
 async function save(e,published){e.preventDefault();if(!form||busy)return;setBusy(true);setError('');setNotice('');try{let p=await saveOrganizerProfile(user.id,{...form,published},exists);setForm(p);setExists(true);setNotice(p.published?'Страница опубликована.':'Черновик сохранён, страница скрыта.')}catch{setError('Не удалось сохранить страницу. Проверьте данные: для создания публичного профиля необходимо иметь хотя бы одно своё мероприятие.')}finally{setBusy(false)}}
 return <OrganizerShell active="public-profile"><div className="max-w-[760px]"><h1 className="text-2xl sm:text-3xl font-bold mb-3">Публичная страница</h1><p className="text-muted mb-6">Расскажите о своей команде. Посетители увидят только заполненные здесь данные и опубликованные события. Данные личного аккаунта остаются закрытыми.</p>
 {error&&<div role="alert" className="text-danger mb-4">{error} {!form&&<button className="underline" onClick={()=>setRetry(n=>n+1)}>Повторить попытку</button>}</div>}
 {!form&&!error?<p role="status">Загрузка…</p>:form&&<form className="community-profile-form" onSubmit={e=>save(e,true)}>
 <label>Публичное название<input value={form.display_name} onChange={e=>change('display_name',e.target.value)} required minLength={2} maxLength={100} placeholder="Название команды или творческое имя"/></label>
 <label>Город<input value={form.city} onChange={e=>change('city',e.target.value)} maxLength={100} placeholder="Москва"/></label>
 <label>О команде<textarea rows={6} value={form.bio} onChange={e=>change('bio',e.target.value)} maxLength={1500} placeholder="Какие события вы организуете?"/></label>
 <p className="text-sm text-muted">Статус: {form.published?'опубликована':'не опубликована'}</p>
 <div className="flex flex-wrap gap-3"><button type="submit" className="primary-action" disabled={busy}>{busy?'Сохраняем…':form.published?'Сохранить публикацию':'Опубликовать страницу'}</button><button type="submit" className="secondary-action" disabled={busy} onClick={e=>{if(e.currentTarget.form.reportValidity())save(e,false);else e.preventDefault()}}>{form.published?'Снять с публикации':'Сохранить черновик'}</button></div>
 {notice&&<p role="status" className="text-teal-deep">{notice}</p>}
 {form.published&&<Link className="inline-action" to={`/organizers/${user.id}`}>Открыть публичную страницу ↗</Link>}
 </form>}
 </div></OrganizerShell>
}

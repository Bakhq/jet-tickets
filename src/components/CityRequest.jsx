import {useEffect,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {useAuth} from '../context/AuthContext.jsx'
import {useLanguage} from '../lib/language.js'
import {supabase} from '../lib/supabaseClient.js'

const cities=['Москва','Санкт-Петербург','Казань','Екатеринбург','Новосибирск','Самара','Уфа','Краснодар','Душанбе','Худжанд','Хорог']

export default function CityRequest({slug}){
 const {user,loading}=useAuth()
 const {lang}=useLanguage()
 const location=useLocation()
 const uid=user&&!user.is_anonymous?user.id:null
 const tj=lang==='tg'
 return <section className="mt-6 p-5 sm:p-7 rounded-3xl border border-border bg-white">
 <h2 className="text-xl font-bold">{tj?'Консерт дар шаҳри ман':'Хочу концерт в своём городе'}</h2>
 <p className="my-3">{tj?'Як шаҳрро интихоб кунед. Ҳунарманд танҳо шумораро мебинад. Ин фармоиши чипта нест.':'Выберите один город. Артист увидит только число запросов по городам. Это не бронь и не обещание концерта.'}</p>
 {!loading&&(uid?<Vote key={uid+slug} uid={uid} slug={slug} tj={tj}/>:<Link className="secondary-action" state={{from:location}} to="/auth">{tj?'Ворид шавед':'Войти и выбрать город'}</Link>)}
 </section>
}

function Vote({uid,slug,tj}){
 const [saved,setSaved]=useState(null),[city,setCity]=useState(''),[busy,setBusy]=useState(false)
 const [error,setError]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{
  let active=true
  setError(false)
  supabase.from('artist_cities').select('city').eq('user_id',uid).eq('artist_slug',slug).maybeSingle().then(({data,error})=>{
   if(!active)return
   if(error)return setError(true)
   setSaved(data?.city||'')
   setCity(data?.city||'')
  })
  return ()=>{active=false}
 },[uid,slug,retry])
 async function change(value){
  setBusy(true)
  const key={user_id:uid,artist_slug:slug}
  const table=supabase.from('artist_cities')
  const query=!value?table.delete().match(key):saved?table.update({city:value}).match(key):table.insert({...key,city:value})
  const {error}=await query.select('city').single()
  setBusy(false)
  if(error){setSaved(null);setError(true);return}
  setSaved(value);setCity(value)
 }
 if(error)return <button className="underline" onClick={()=>setRetry(retry+1)}>{tj?'Хато. Аз нав кӯшиш кунед':'Не удалось проверить запрос. Повторить'}</button>
 if(saved===null)return <p role="status">…</p>
 return <><div className="flex flex-wrap gap-3">
 <select className="rounded-xl border p-3 bg-transparent max-w-full" aria-label={tj?'Шаҳр':'Город концерта'} value={city} disabled={busy} onChange={e=>setCity(e.target.value)}>
 <option value="">{tj?'Шаҳрро интихоб кунед':'Выберите город'}</option>{cities.map(c=><option key={c}>{c}</option>)}</select>
 <button className="primary-action disabled:opacity-50" disabled={busy||!city||city===saved} onClick={()=>change(city)}>{tj?'Сабт кардан':'Сохранить выбор'}</button>
 {saved&&<button className="underline" disabled={busy} onClick={()=>change('')}>{tj?'Бекор кардан':'Отозвать запрос'}</button>}</div>
 <p className="mt-2" role="status">{saved?(tj?'Интихоби шумо · ':'Ваш выбор · ')+saved:(tj?'Шаҳр интихоб нашудааст':'Город пока не выбран')}</p></>
}

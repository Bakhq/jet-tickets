import {useLanguage} from '../lib/language.js'
import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

async function request(action,target=null,rating=null,message=null){
 const {data,error}=await supabase.rpc('audience_feedback',{action,target,rating,message})
 if(error)throw error
 if((action==='queue'||action==='published')&&!Array.isArray(data))throw Error('queue')
 return data
}
function useList(action,id,member=false){
 const [state,set]=useState(null),[version,reload]=useState(0)
 useEffect(()=>{
  let live=true
  set(null)
  Promise.all([request(action,id),member?request('mine',id):null])
   .then(([items,mine])=>{if(live)set({items,mine})})
   .catch(()=>{if(live)set(false)})
  return ()=>{live=false}
 },[action,id,member,version])
 return [state,()=>reload(v=>v+1)]
}
export function Feedback({id,member}){
 const {t,lang}=useLanguage()

 const [state,refresh]=useList('list',id,member)
 const [busy,lock]=useState(false),[error,fail]=useState(false)
 async function submit(e){
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  lock(true);fail(false)
  try{await request('submit',id,Number(f.get('rating')),f.get('note').trim());refresh()}
  catch{fail(true)}finally{lock(false)}
 }
 if(!state)return state===null?<p>{t("Загружаем отзывы…")}</p>:<button className="underline" onClick={refresh}>{t("Повторить загрузку отзывов")}</button>
 const {items,mine}=state
 return <section className="my-6 rounded-2xl border border-border p-5 space-y-3">
  <h2 className="text-xl font-bold">{t("Отзывы зрителей")}</h2>
  <p>{items.count?'★ '+items.average+' / 5 · '+items.count:t('Пока нет опубликованных отзывов.')}</p>
  {items.rows.map((r,i)=><article key={i} className="border-t py-3 break-words"><strong>{'★'.repeat(r.stars)}</strong>{r.scanned&&<span className="ml-3 text-sm font-semibold">{lang==='tg'?'✓ Чипта дар даромад санҷида шуд':'✓ Билет проверен на входе'}</span>}<p>{r.note}</p></article>)}
  {mine?.state==='pending'&&<p role="status">{t("Ваш отзыв на модерации")}</p>}
  {mine?.state==='published'&&<p>{t("Ваш отзыв опубликован")}</p>}
  {!member&&<p>{t("Войдите в аккаунт, с которого оформляли билет или регистрацию, чтобы оставить отзыв.")}</p>}
  {mine?.eligible&&(!mine.state||mine.state==='rejected')&&<form onSubmit={submit} className="culture-form grid gap-3">
   {mine.state==='rejected'&&<p>{t("Отзыв не прошёл модерацию. Можно отправить новый текст.")}</p>}
   <label>{t("Ваша оценка")}<select name="rating" required defaultValue=""><option disabled value="">{t("Выбрать")}</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} {t("из 5")}</option>)}</select></label>
   <label>{t("Публичный отзыв без имени")}<textarea name="note" required minLength={3} maxLength={600} placeholder={t("Что запомнилось? Не указывайте контакты или данные билета.")}/></label>
   <button className="primary-action" disabled={busy}>{t("Отправить на модерацию")}</button>
   {error&&<p role="alert">{t("Не удалось отправить. Проверьте текст и повторите попытку.")}</p>}
  </form>}
 </section>
}
export function FeedbackQueue(){
 const {t}=useLanguage()

 const [mode,change]=useState('queue'),[busy,lock]=useState(false),[error,fail]=useState(false)
 const [state,refresh]=useList(mode,null)
 async function decide(action,id){
  lock(true);fail(false)
  try{await request(action,id);refresh()}catch{fail(true)}finally{lock(false)}
 }
 return <details className="my-6 border border-border p-4 rounded-xl">
  <summary className="cursor-pointer font-bold">{t("Отзывы зрителей")}</summary>
  <select value={mode} aria-label={t("Статус отзывов")} className="my-3 p-2 rounded-xl" onChange={e=>change(e.target.value)}><option value="queue">{t("На модерации")}</option><option value="published">{t("Опубликованные")}</option></select>
  <button className="ml-3 underline" onClick={refresh}>{t("Обновить")}</button>
  {!state?<p>{state===null?t('Загрузка…'):t('Ошибка загрузки отзывов')}</p>:!state.items.length?<p>{t("Список пуст")}</p>:state.items.map(r=><article key={r.id} className="py-4 border-t break-words">
   <strong>{r.title} · {r.stars} / 5</strong><p>{r.note}</p>
   {mode==='queue'&&<button disabled={busy} className="primary-action" onClick={()=>decide('publish',r.id)}>{t("Опубликовать")}</button>}
   <button disabled={busy} className="secondary-action" onClick={()=>decide('reject',r.id)}>{mode==='queue'?t('Отклонить'):t('Снять с публикации')}</button>
  </article>)}
  {error&&<p role="alert">{t("Решение не сохранено. Обновите список.")}</p>}
 </details>
}

import {useEffect,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {useLanguage} from '../lib/language.js'
import {supabase} from '../lib/supabaseClient.js'
import {useAuth} from '../context/AuthContext.jsx'
import StaticPage from './StaticPage.jsx'

function useText(){
 const {lang}=useLanguage()
 return (ru,tj)=>lang==='tg'?tj:ru
}

function Panel({rpc,target=null,children}){
 const tr=useText()
 const [data,set]=useState(null),[busy,lock]=useState(true),[error,fail]=useState(false)
 const [attempt,retry]=useState(0)
 useEffect(()=>{
  let live=true
  lock(true);fail(false);set(null)
  supabase.rpc(rpc,{target}).then(({data,error})=>{
   if(live){set(data);fail(Boolean(error));lock(false)}
  })
  return ()=>{live=false}
 },[rpc,target,attempt])
 async function save(values){
  lock(true);fail(false)
  try{
   const result=await supabase.rpc(rpc,values)
   if(result.error)throw result.error
   set(result.data)
  }catch{fail(true)}finally{lock(false)}
 }
 return <div aria-busy={busy}>
 {error&&<p role="alert">{tr('Ошибка запроса.','Хатои дархост.')} <button className="underline" onClick={()=>retry(attempt+1)}>{tr('Загрузить заново','Аз нав бор кунед')}</button></p>}
 {busy&&<p role="status">…</p>}
 {data&&<fieldset className="grid gap-3 min-w-0" disabled={busy}>{children(data,save)}</fieldset>}
 </div>
}

export function EventPlan({id}){
 const tr=useText(),location=useLocation()
 const {user}=useAuth()
 return <section className="my-5 rounded-2xl border border-border p-5 space-y-3">
 <h2 className="text-xl font-bold">{tr('Кто собирается?','Кӣ меравад?')}</h2>
 <p>{tr('Другие увидят только число участников. Отметку можно снять. Она не бронирует место.','Дигарон танҳо шумораи иштирокчиёнро мебинанд. Интихобро бекор карда метавонед. Ҷой банд намешавад.')}</p>
 {!user||user.is_anonymous?<Link className="underline" to="/auth" state={{from:location}}>{tr('Войти и отметить планы','Ворид шавед')}</Link>:
 <Panel rpc="event_plan" target={id}>{(data,save)=><>
 <p role="status">{tr('Планируют прийти','Меоянд')} · {data.total} / {tr('из них ищут компанию','аз онҳо ҳамроҳ меҷӯянд')} · {data.company}</p>
 <div className="flex flex-wrap gap-2">
 {['going','company'].map((choice,i)=><button type="button" className={data.mine===choice?'primary-action':'secondary-action'} key={choice} aria-pressed={data.mine===choice} onClick={()=>save({target:id,choice})}>{i?tr('Ищу компанию','Ҳамроҳ меҷӯям'):tr('Я иду','Ман меравам')}</button>)}
 {data.mine&&<button type="button" className="underline p-2" onClick={()=>save({target:id,choice:'clear'})}>{tr('Снять отметку','Бекор кардан')}</button>}
 </div>
 {data.mine==='company'&&<a className="underline" href={'https://t.me/share/url?url='+encodeURIComponent('https://jetona.ru'+location.pathname)+'&text='+encodeURIComponent(tr('Пойдём вместе?','Якҷо меравем?'))} target="_blank" rel="noopener noreferrer">{tr('Пригласить друзей в Telegram','Дӯстонро дар Telegram даъват кунед')} ↗</a>}
 </>}</Panel>}
 </section>
}

export function Partners({id}){
 const tr=useText()
 const [open,toggle]=useState(false)
 return <div className="my-4">
 <button className="secondary-action" type="button" aria-expanded={open} onClick={()=>toggle(!open)}>{tr('Вознаграждения партнёров','Мукофоти шарикон')}</button>
 {open&&<Panel rpc="partner_estimate" target={id}>{(data,save)=><>
 <p className="mt-4">{tr('Прогноз по каждому коду REF-. Учитываются разные покупатели оплаченных заказов. Возвраты и заявки на возврат исключены. Деньги не начисляются.','Ҳисоби тахминӣ барои ҳар рамзи REF-. Танҳо харидорони гуногун бо фармоишҳои пардохтшуда. Бозгашт ва дархости бозгашт ҳисоб намешаванд. Пардохт анҷом намешавад.')}</p>
 <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  save({target:id,goal:Number(f.get('goal')),reward:Number(f.get('reward'))})
 }}>
 <label>{tr('За каждые N покупателей','Барои ҳар N харидор')}<input className="w-full border rounded-xl p-3" name="goal" type="number" min="1" max="100000" required defaultValue={data.goal}/></label>
 <label>{tr('Бонус, ₽','Мукофот, ₽')}<input className="w-full border rounded-xl p-3" name="reward" type="number" min="0" max="1000000" required defaultValue={data.reward}/></label>
 <button className="primary-action">{tr('Сохранить и рассчитать','Сабт ва ҳисоб кардан')}</button>
 </form>
 <p role="status">{tr('Действующее правило','Қоидаи ҷорӣ')} · {data.goal} → {data.reward} ₽</p>
 {!data.rows.length&&<p>{tr('Создайте партнёрский код в разделе промокодов.','Рамзи шарикро дар бахши рамзҳои тахфиф созед.')}</p>}
 {data.rows.map(r=><p className="break-all" key={r.code}>{r.code} · {tr('Покупателей','Харидорон')} {r.buyers} · {r.estimate} ₽</p>)}
 </>}</Panel>}
 </div>
}

export default function VenueDesk(){
 const {lang}=useLanguage(),tr=useText(),location=useLocation()
 const {user,loading}=useAuth()
 return <StaticPage lang={lang} title={tr('Кабинет площадки','Утоқи макон')} lead={tr('Расписание и личный план подготовки. Вместимость для расчёта не меняет лимит билетов.','Ҷадвал ва нақшаи шахсии омодагӣ. Шумораи ҷойҳо лимити чиптаро тағйир намедиҳад.')}>
 {loading?'…':!user||user.is_anonymous?<Link to="/auth" state={{from:location}} className="primary-action">{tr('Войти в кабинет','Ворид шудан')}</Link>:
 <Panel key={user.id} rpc="venue_desk">{(rows,save)=><>
 {!rows.length&&<p>{tr('Нет назначенных предстоящих событий.','Чорабинии наздик таъйин нашудааст.')}</p>}
 {rows.map(r=><form key={r.id} className="rounded-3xl bg-white border border-border p-5 grid gap-3" onSubmit={e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  save({target:r.id,seats:Number(f.get('seats')),confirmed:f.has('ready')})
 }}>
 <h2 className="font-bold text-xl">{r.title}</h2>
 <p>{r.day.split('-').reverse().join('.')} · {r.time?.slice(0,5)} · {r.name} · {r.city} {r.address}</p>
 <p>{tr('Планируют прийти','Меоянд')} · {r.interest}</p>
 <label>{tr('Мест в зале','Ҷойҳо')}<input className="block border p-3 rounded-xl w-full" type="number" name="seats" min="1" max="1000000" required defaultValue={r.capacity??''}/></label>
 <label><input type="checkbox" name="ready" defaultChecked={r.ready}/> {tr('Зал готов','Толор омода аст')}</label>
 <button className="primary-action">{tr('Сохранить','Сабт кардан')}</button>
 <p role="status">{r.capacity&&[r.capacity,r.ready?tr('Готово','Омода'):tr('Подготовка','Омодагӣ')].join(' · ')}</p>
 </form>)}
 </>}</Panel>}
 <Link className="underline" to="/contacts">{tr('Запросить доступ к событию','Дархости дастрасӣ ба чорабинӣ')} →</Link>
 </StaticPage>
}

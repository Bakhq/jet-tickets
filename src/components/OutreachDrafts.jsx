import CampaignLetter from './CampaignLetter.jsx'
import {giftCode} from '../lib/campaignLetter.js'
import PromoReport from './PromoReport.jsx'
import GuestPass from './GuestPass.jsx'
import {useLanguage,switchLanguage} from '../lib/language.js'
import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

const table='event_outreach_drafts'
export default function OutreachDrafts({events}){
 const {lang,t}=useLanguage()
 const [id,select]=useState('')
 if(!events.length)return null
 const selected=events.find(e=>e.eventId===id)
 return <details className="bg-white border border-border rounded-2xl p-5 mb-6">
  <summary className="font-bold cursor-pointer">{t('Промокоды и приглашённые гости')}</summary>
  <button type="button" className="secondary-action mt-3" aria-label={lang==='ru'?'Переключить на тоҷикӣ':'Переключить на русский'} onClick={switchLanguage}>{lang==='ru'?'TJ':'RU'}</button>
  <p className="text-sm text-muted my-3">{lang==='tg'?'Рамзро пас аз сабт фаъол кунед. Тахфиф ба тамоми банд татбиқ мешавад. Даъват ҷойро банд намекунад. QR-ро шахсан диҳед.':'После сохранения включите код. Скидка действует на всю бронь по заданным условиям. Отключение не меняет уже оформленные брони. Приглашения не резервируют места. Передайте QR гостю лично.'}</p>
  <label className="block">{t('Выберите событие')}
   <select className="w-full border rounded-xl p-3" value={selected?id:''} onChange={e=>select(e.target.value)}>
    <option value="">{t('Выбрать…')}</option>
    {events.map(e=><option key={e.eventId} value={e.eventId}>{e.title} · {e.rawDate}</option>)}
   </select>
  </label>
  {selected&&<DraftList key={id} id={id} event={selected}/>}
 </details>
}

function DraftList({id,event}){
 const {t,lang}=useLanguage()
 const [mode,choose]=useState('promo'),[info,setInfo]=useState(null)
 useEffect(()=>{
  let live=true
  supabase.from('events').select('slug,holds_enabled').eq('id',id).maybeSingle().then(({data})=>{if(live)setInfo(data)})
  return ()=>{live=false}
 },[id])
 const active=['active','low'].includes(event.status)
 const refresh=()=>reload(n=>n+1)
 const [rows,setRows]=useState(null),[notice,report]=useState(''),[busy,lock]=useState(false)
 const [guest,toggle]=useState(false),[search,filter]=useState(''),[retry,reload]=useState(0)
 useEffect(()=>{
   let active=true
   supabase.from(table).select('id,label,kind,amount,admitted_at,promo_active').eq('event_id',id).order('created_at',{ascending:false}).limit(501)
    .then(({data,error})=>{if(active)setRows(error?false:data)})
   return ()=>{active=false}
 },[id,retry])
 if(rows===null)return <p role="status">{t('Загрузка…')}</p>
 if(!rows)return <button className="secondary-action" onClick={()=>reload(retry+1)}>{t('Ошибка загрузки. Повторить')}</button>
 const list=rows.filter(r=>(r.kind==='guest')===guest)
 async function save(e){
   e.preventDefault()
   if(busy)return
   const form=e.currentTarget,fields=new FormData(form)
   const name=String(fields.get('label')||'').trim()
   const label=guest?name:mode==='gift'?giftCode():mode==='partner'?'REF-'+name.toUpperCase():name.toUpperCase()
   if(!guest&&mode==='partner'&&!/^[A-Z0-9_-]{3,26}$/.test(name.toUpperCase()))return report('Укажите код партнёра от 3 до 26 символов.')
   if(!guest&&mode==='promo'&&/^(GIFT|REF)-/.test(label))return report('Для этого префикса выберите сертификат или партнёра.')
   const kind=guest?'guest':mode==='gift'?'rub':fields.get('kind')
   const amount=guest?null:Number(fields.get('amount'))
   if(!label||(!guest&&!/^[A-Z0-9_-]{3,30}$/.test(label)))return report('Проверьте имя или код. Для кода используйте от 3 до 30 латинских букв, цифры, дефис или подчёркивание.')
   if(!guest&&(!Number.isInteger(amount)||amount<1||amount>(kind==='percent'?100:1000000)))return report('Укажите целую скидку от 1 до 100 % или до 1 000 000 ₽.')
   lock(true)
   try{
    const {data,error}=await supabase.from(table).insert({event_id:id,label,kind,amount}).select('id,label,kind,amount,admitted_at,promo_active').single()
    if(error)throw error
    setRows([data,...rows]);form.reset();report('Запись сохранена.')
   }catch(err){report(err.code==='23505'?'Такой промокод уже есть.':'Не удалось сохранить. Обновите список перед повтором.')}
   finally{lock(false)}
 }
 async function activate(row){
   if(busy)return
   lock(true)
   try{
    const enabled=!row.promo_active
    const {data,error}=await supabase.rpc('set_promo',{code_id:row.id,enabled})
    if(error||data!==true)throw Error()
    setRows(old=>old.map(r=>r.id===row.id?{...r,promo_active:enabled}:r))
    report('')
   }catch{report(lang==='tg'?'Тағйир додани ҳолат муяссар нашуд.':'Не удалось изменить статус кода.')}
   finally{lock(false)}
 }
 async function remove(row){
   if(busy||!window.confirm(t(row.kind==='guest'?'Удалить гостя и аннулировать QR-код?':'Удалить промокод?')+' «'+row.label+'»'))return
   lock(true)
   try{
    const {error}=await supabase.from(table).delete().eq('event_id',id).eq('id',row.id).select('id').single()
    if(error)throw error
    setRows(rows.filter(r=>r.id!==row.id));report('Запись удалена.')
   }catch{report('Не удалось удалить запись.')}
   finally{lock(false)}
 }
 return <div className="mt-4">
  <div className="flex flex-wrap gap-2">{['Промокоды','Список гостей'].map((title,i)=>
   <button key={title} disabled={busy} aria-pressed={guest===!!i} className={guest===!!i?'primary-action':'secondary-action'}
    onClick={()=>{toggle(!!i);filter('');report('')}}>{t(title)}</button>)}</div>
  {!guest&&active&&info?.slug&&<CampaignLetter event={event} slug={info.slug}/>}
  {!guest&&<div className="my-4 space-y-3">
    <select className="w-full rounded-xl p-3 border" aria-label={t("Вид предложения")} value={mode} onChange={e=>{choose(e.target.value);report('')}}>
     <option value="promo">{t("Обычная скидка")}</option><option value="gift">{t("Подарочный сертификат на скидку")}</option><option value="partner">{t("Партнёрский код")}</option>
    </select>
    {mode==='gift'&&<p>{t("Одно применение на всю бронь. После создания включите код и передайте сертификат лично. Остаток не переносится.")}</p>}
    {mode==='partner'&&<p>{t("Назначьте каждому партнёру отдельный код. После активации откройте ссылку под кодом. Скидка учитывается при применении к брони.")}</p>}
    {info&&!info.holds_enabled&&<p role="status">{t("Бронирование с промокодами для этого события отключено. Подготовленные коды пока нельзя применить.")}</p>}
  </div>}
  {!guest&&<PromoReport eventId={id}/>}
  {guest&&(active?<GuestPass event={event} onUsed={refresh}/>:<p>{t('QR доступен после публикации события.')}</p>)}
  <form key={String(guest)+mode} onSubmit={save} className="culture-form my-4">
   <fieldset disabled={busy} className="min-w-0 grid gap-3 sm:grid-cols-2">
    {(guest||mode!=='gift')&&<label>{guest?t('Имя гостя'):mode==='partner'?t('Код партнёра'):t('Промокод')}<input name="label" required maxLength={guest?80:30} placeholder={guest?t('Имя и фамилия'):'JETUNA10'}/></label>}
    {!guest&&<><label>{mode==='gift'?t('Номинал в рублях'):t('Размер скидки')}<input name="amount" type="number" min="1" max="1000000" required/></label>
     {mode!=='gift'&&<label>{t('Единица скидки')}<select name="kind"><option value="percent">{t('Проценты')}</option><option value="rub">{t('Рубли')}</option></select></label>}</>}
    <button className="primary-action">{guest?t('Добавить гостя'):mode==='gift'?t('Создать сертификат'):t('Сохранить промокод')}</button>
   </fieldset>
  </form>
  <div role="status">{t(notice)}</div>
  {rows.length>500&&<p>{t('Показана только последняя 501 запись.')}</p>}
  <label>{t('Поиск')} ({list.length})<input className="border rounded-xl w-full p-3" value={search} onChange={e=>filter(e.target.value)}/></label>
  {list.filter(r=>r.label.toLowerCase().includes(search.trim().toLowerCase())).map(r=>
   <div key={r.id} className="flex flex-wrap justify-between items-center gap-2 border-b py-3">
    <span className="break-all">{r.label}{!guest&&' · '+r.amount+(r.kind==='percent'?' %':' ₽')}</span>
    {!guest&&<button disabled={busy} className="secondary-action" onClick={()=>activate(r)}>
     {r.promo_active?(lang==='tg'?'Ғайрифаъол кардан':'Отключить код'):(lang==='tg'?'Фаъол кардан':'Включить код')}
    </button>}
    {!guest&&r.promo_active&&active&&info?.slug&&<CampaignLetter event={event} slug={info.slug} row={r} previewOnly={!info.holds_enabled}/>}
    {!guest&&<PromoSettings row={r} update={values=>setRows(old=>old.map(item=>item.id===r.id?{...item,...values}:item))}/>}
    {guest&&active&&!r.admitted_at&&<GuestPass event={event} row={r} onUsed={refresh}/>}
    {r.admitted_at?<strong>{t('Вход отмечен')}</strong>:<button disabled={busy} className="text-danger"  onClick={()=>remove(r)}>{t('Удалить')}</button>}
   </div>)}
 </div>
}

function PromoSettings({row,update}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const [open,show]=useState(false),[busy,lock]=useState(false),[notice,report]=useState('')
 const moscow=value=>value?new Date(Date.parse(value)+10800000).toISOString().slice(0,16):''
 async function request(settings=null){
  if(busy)return
  lock(true);report('')
  try{
   const {data,error}=await supabase.rpc('promo_settings',{code_id:row.id,settings})
   if(error||!data)throw Error()
   update(data);show(true)
   if(settings)report(t('Условия сохранены.','Шартҳо сабт шуданд.'))
  }catch{report(t('Проверьте условия и повторите попытку.','Шартҳоро санҷед ва дубора кӯшиш кунед.'))}
  finally{lock(false)}
 }
 function save(e){
  e.preventDefault()
  const values=Object.fromEntries(new FormData(e.currentTarget))
  for(const key of ['promo_from','promo_until'])values[key]=values[key]?values[key]+':00+03:00':null
  for(const key of ['amount','buyer_limit','promo_limit'])values[key]=Number(values[key])||null
  if(values.promo_from&&values.promo_until&&values.promo_from>=values.promo_until)
   return report(t('Окончание должно быть позже начала.','Анҷом бояд баъд аз оғоз бошад.'))
  return request(values)
 }
 return <div className="w-full min-w-0">
  <button className="underline" disabled={busy} onClick={()=>open?show(false):request()}>
   {open?t('Свернуть','Пӯшидан'):t('Условия и статистика','Шартҳо ва омор')}
  </button>
  {open&&<form className="culture-form my-3" onSubmit={save}>
   <fieldset disabled={busy} className="grid gap-3 min-w-0 sm:grid-cols-2">
    <p className="sm:col-span-2">{t('Активные брони','Бандҳои фаъол')} — {row.held} · {t('Подтверждённые заказы','Фармоишҳои тасдиқшуда')} — {row.used} · {t('Сумма скидок','Маблағи тахфифҳо')} — {row.saved} ₽</p>
    <label>{t('Скидка','Тахфиф')}<input name="amount" required type="number" min="1" max="1000000" defaultValue={row.amount}/></label>
    <label>{t('Единица','Воҳид')}<select name="kind" defaultValue={row.kind}><option value="percent">%</option><option value="rub">₽</option></select></label>
    <label>{t('Начало (МСК)','Оғоз (Москва)')}<input type="datetime-local" name="promo_from" defaultValue={moscow(row.promo_from)}/></label>
    <label>{t('Окончание (МСК)','Анҷом (Москва)')}<input type="datetime-local" name="promo_until" defaultValue={moscow(row.promo_until)}/></label>
    <label>{t('Общий лимит','Ҳадди умумӣ')}<input name="promo_limit" type="number" min="1" max="1000000" defaultValue={row.promo_limit??''}/></label>
    <label>{t('На покупателя','Барои як харидор')}<input name="buyer_limit" type="number" min="1" max="1000000" defaultValue={row.buyer_limit??''}/></label>
    <p className="sm:col-span-2 text-sm">{t('Пустое поле означает отсутствие ограничения. Каждая активная бронь временно занимает одно применение. Изменения действуют для новых применений.','Майдони холӣ маънои набудани маҳдудиятро дорад. Ҳар банд як истифодаро муваққатан мегирад. Тағйирот барои истифодаи наванд.')}</p>
    <button className="primary-action">{t('Сохранить условия','Сабти шартҳо')}</button>
   </fieldset>
  </form>}
  <p role="status">{notice}</p>
 </div>
}

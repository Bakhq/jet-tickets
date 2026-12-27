import {useState} from 'react'
import {useLanguage} from '../lib/language.js'
import {supabase} from '../lib/supabaseClient.js'

function csvCell(value){
 const str=String(value??'')
 const safe=/^[=+@-]/.test(str)?"'"+str:str
 return '"'+safe.replaceAll('"','""')+'"'
}

function download(id,rows){
 const text=rows.map(row=>row.map(csvCell).join(';')).join('\r\n')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}))
 link.download='promos-'+id+'.csv'
 document.body.appendChild(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

const date=value=>value?new Date(value).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'}):''

export default function PromoReport({eventId}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const [data,set]=useState(null),[busy,lock]=useState(false),[filter,select]=useState('')
 const states={on:t('Включён','Фаъол'),off:t('Выключен','Ғайрифаъол'),future:t('Запланирован','Ба нақша гирифта шудааст'),ended:t('Истёк','Муҳлат гузашт'),full:t('Лимит занят','Ҳадд пур шуд')}
 async function refresh(){
  lock(true)
  try{
   const result=await supabase.rpc('promo_report',{event_arg:eventId})
   if(result.error||!Array.isArray(result.data?.rows))throw Error()
   set(result.data)
  }catch{set(false)}
  finally{lock(false)}
 }
 const rows=(data?.rows||[]).filter(r=>!filter||r.state===filter)
 const sum=key=>rows.reduce((n,r)=>n+Number(r[key]),0)
 const titles=[t('Код','Рамз'),t('Статус','Ҳолат'),t('Скидка','Тахфиф'),t('Брони','Бандҳо'),t('Заказы','Фармоишҳо'),t('Скидки, ₽','Тахфифҳо, ₽'),t('Остаток','Боқимонда'),t('Лимит','Ҳадд'),t('На покупателя','Барои харидор'),t('Начало (МСК)','Оғоз (Москва)'),t('Конец (МСК)','Анҷом (Москва)')]
 const body=rows.map(r=>[r.code,states[r.state],r.amount+(r.kind==='rub'?' ₽':' %'),r.held,r.used,r.saved,r.cap==null?'∞':Math.max(0,r.cap-r.used-r.held),r.cap,r.per,date(r.starts),date(r.ends)])
 return <section className="my-4 min-w-0">
  <button type="button" className="secondary-action" disabled={busy} onClick={refresh}>
   {busy?t('Загрузка…','Боргирӣ…'):data?t('Обновить отчёт','Нав кардани ҳисобот'):t('Отчёт по промокодам','Ҳисоботи рамзҳои тахфиф')}
  </button>
  {data===false&&<p role="alert">{t('Не удалось получить отчёт. Повторите попытку.','Ҳисобот дастрас нест. Дубора кӯшиш кунед.')}</p>}
  {data&&<>
   <button className="underline p-2" disabled={busy} onClick={()=>{set(null);select('')}}>{t('Скрыть отчёт','Пинҳон кардан')}</button>
   <p className="text-sm text-muted my-2">{date(data.at)} МСК · {t('Удалённые коды исключены. Заказы и скидки учитываются при подтверждении, без вычета возвратов.','Рамзҳои ҳазфшуда дохил нестанд. Фармоишҳо ва тахфифҳо ҳангоми тасдиқ бе тарҳи баргардониҳо ҳисоб мешаванд.')}</p>
   <div className="flex flex-wrap gap-2">
    <select className="border rounded-xl p-2 max-w-full" value={filter} onChange={e=>select(e.target.value)} aria-label={t('Статус кода','Ҳолати рамз')}>
     <option value="">{t('Все статусы','Ҳамаи ҳолатҳо')}</option>
     {Object.entries(states).map(([v,label])=><option key={v} value={v}>{label}</option>)}
    </select>
    <button className="primary-action" disabled={busy||!rows.length} onClick={()=>download(eventId,[titles,...body])}>{t('Скачать CSV','Боргирии CSV')}</button>
   </div>
   <p className="my-3 font-semibold" role="status">{t('Кодов','Рамзҳо')} — {rows.length} · {titles[3]} — {sum('held')} · {titles[4]} — {sum('used')} · {titles[5]} — {sum('saved')}</p>
   {rows.length>0&&<div className="overflow-auto max-h-80" tabIndex={0}>
    <table className="text-sm whitespace-nowrap text-left">
     <thead className="sticky top-0 bg-white"><tr>{titles.map(title=><th key={title} className="p-2">{title}</th>)}</tr></thead>
     <tbody>{body.map(row=><tr key={row[0]} className="border-t">{row.map((cell,i)=><td key={i} className="p-2">{cell??'—'}</td>)}</tr>)}</tbody>
    </table>
   </div>}
  </>}
 </section>
}

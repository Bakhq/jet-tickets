import {budget} from '../lib/budget.mjs'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'
import {useLanguage} from '../lib/language.js'
import {SERVICE_FEE_RATE} from '../lib/api.js'
import {setSeo} from '../lib/seo.js'

const example=[{price:'2000',qty:'40'}]
const percent=Math.round(SERVICE_FEE_RATE*100)
const valid=v=>/^(0|[1-9]\d{0,6})$/.test(v)&&Number(v)<=1000000
const money=kopecks=>(kopecks/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'

export default function Pricing(){
 const {lang,t}=useLanguage()
 const tj=lang==='tg'
 const [rows,set]=useState(example)
 const title=tj?'Тарифҳо барои баргузоркунандагон':'Тарифы для организаторов'
 const lead=tj?'Ҳисоб кунед, ки пас аз пардохти ҳаққи хизмат чӣ қадар маблағ мемонад.':'Рассчитайте, сколько останется от продажи билетов после комиссии Jetūna.'
 useEffect(()=>{setSeo('/pricing',title+' — Jetūna',lead)},[title,lead])
 const ok=rows.every(r=>valid(r.price)&&valid(r.qty))
 const gross=rows.reduce((sum,r)=>sum+Number(r.price)*Number(r.qty),0)
 const [costs,changeCosts]=useState(['0','0','0','0'])
 const plan=ok&&costs.every(valid)?budget(rows,costs,percent):null
 const fee=gross*percent
 const fields=[['price',tj?'Нарх, ₽':'Цена, ₽'],['qty',tj?'Шумораи чиптаҳо':'Количество билетов']]
 const labels=tj?['Даромад','Ҳаққи хизмат','Пас аз пардохти ҳаққи хизмат']:['Выручка','Комиссия','После комиссии']
 return <StaticPage lang={lang} title={title} lead={lead}>
  <div className="grid grid-cols-2 gap-3">
   {[[percent+'%',tj?'Аз нархи чиптаи фурӯхташуда':'От цены проданного билета'],['0 ₽',tj?'Барои нашр ва обуна':'За размещение и подписку']].map(([value,label])=>
    <div key={value} className="rounded-2xl bg-white border border-border p-4"><strong className="block text-3xl text-teal-deep">{value}</strong>{label}</div>)}
  </div>
  <p>{tj?'Ҳаққи хизмат ба нархи чипта дохил аст. Барои чорабинии ройгон ҳаққи хизмат нест. Фурӯш ҳоло дастрас нест.':'Комиссия включена в цену билета. Для бесплатных мероприятий она равна нулю. Продажи пока закрыты.'}</p>
  <section className="rounded-3xl bg-white border border-border p-4 sm:p-6">
   <h2 className="text-xl font-bold">{tj?'Ҳисобкунак':'Калькулятор дохода'}</h2>
   <p className="text-sm text-muted-2 mt-1">{tj?'Шумораи чиптаҳоеро ворид кунед, ки фурӯхтан мехоҳед.':'Укажите, сколько билетов планируете продать в каждой категории.'}</p>
   {rows.map((row,i)=><fieldset key={i} className="min-w-0 mt-5">
    <legend className="font-semibold">{tj?'Навъ':'Категория'} {i+1}</legend>
    <div className="grid grid-cols-2 gap-3 mt-2">
     {fields.map(([key,label])=><label key={key} className="min-w-0 text-sm flex flex-col justify-end">{label}
      <input inputMode="numeric" autoComplete="off" value={row[key]} aria-invalid={!valid(row[key])}
       className="w-full text-base border border-border rounded-xl mt-1 p-3 aria-invalid:border-red-600"
       onChange={e=>set(rows.map((r,j)=>i===j?{...r,[key]:e.target.value}:r))}/>
     </label>)}
    </div>
    {rows.length>1&&<button type="button" className="text-danger text-sm py-2" onClick={()=>set(rows.filter((_,j)=>j!==i))}>{tj?'Нест кардани навъ':'Удалить категорию'} {i+1}</button>}
   </fieldset>)}
   {!ok&&<p role="alert" className="text-danger mt-3">{tj?'Адади бутун аз 0 то 1 000 000 ворид кунед.':'Введите целое число от 0 до 1 000 000 в каждом поле.'}</p>}
   <div className="flex items-center flex-wrap gap-4 my-5">
    <button className="font-semibold text-teal-deep disabled:opacity-50" disabled={rows.length>=10} onClick={()=>set([...rows,{price:'',qty:'1'}])}>{tj?'+ Иловаи навъ':'+ Добавить категорию'}</button>
    <button className="underline text-sm" onClick={()=>set(example)}>{tj?'Бозгашт ба мисол':'Вернуть пример'}</button>
   </div>
   <dl className="bg-[#103f39] text-white rounded-2xl p-4 sm:p-6 grid gap-3" aria-live="polite" aria-atomic="true">
    {[gross*100,fee,gross*100-fee].map((value,i)=><div key={i} className={'flex flex-wrap justify-between items-baseline gap-1 '+(i===2?'border-t border-white/30 pt-3 font-bold text-xl':'')}>
     <dt>{labels[i]}{i===1?' · '+percent+'%':''}</dt>
     <dd className="tabular-nums">{ok?money(value):'—'}</dd>
    </div>)}
   </dl>
   <p className="text-sm text-muted-2 mt-3">{tj?'Ҳисоб тахминӣ аст. Андоз, баргардонидани маблағ ва хароҷоти шумо ба ҳисоб гирифта нашудаанд.':'Это примерный расчёт без налогов, возвратов и ваших расходов на мероприятие.'}</p>
  </section>
  <section className="p-5 bg-white border border-border rounded-3xl">
   <h2 className="text-xl font-semibold">{tj?'Буҷети чорабинӣ':'Бюджет мероприятия'}</h2>
   <div className="grid sm:grid-cols-2 gap-3 my-4">
    {(tj?['Иҷора','Даста','Реклама','Дигар']:['Аренда','Команда','Реклама','Другие расходы']).map((label,i)=>
     <label key={i}>{label}, ₽<input className="block rounded-xl p-3 border w-full bg-transparent" inputMode="numeric" value={costs[i]} aria-invalid={!valid(costs[i])} onChange={e=>changeCosts(costs.map((v,k)=>k===i?e.target.value:v))}/></label>)}
   </div>
   <div aria-live="polite">{plan?<><strong>{tj?'Бақия пеш аз андоз':'Остаток до налогов'} · {money(plan.balance)}</strong>
   <p>{tj?'Барои пӯшонидани хароҷот чипта лозим аст':'Билетов для покрытия затрат'} · {plan.needed??(tj?'Ҷойҳо кофӣ нестанд':'Не хватит мест при этих ценах')}</p>
   <p className="text-sm mt-2">{tj?'Ҳисоби тахминӣ бо нархи миёна ва ҳаққи хизмат, бе бозгашт.':'Оценка по средней цене с учётом количества мест в каждом тарифе и комиссии. Возвраты не учтены.'}</p></>:tj?'Адади бутун аз 0 то 1 000 000 ворид кунед':'Введите целые числа от 0 до 1 000 000'}</div>
  </section>
  <p>{tj?'Шартҳои ниҳоиро пеш аз нашри аввал тасдиқ мекунем. Пардохт ба суратҳисоби баргузоркунанда пас аз чорабинӣ пешбинӣ шудааст.':'Итоговые условия подтверждаем до первой публикации. После запуска продаж выплаты планируются на реквизиты организатора после события.'}</p>
  <div className="flex flex-wrap items-center gap-5">
   <Link className="primary-action" to="/organizers">{t('Организаторам')}</Link>
   <Link className="underline" to="/contacts">{t('Контакты')}</Link>
  </div>
 </StaticPage>
}

import {useState} from 'react'
import {useLanguage} from '../lib/language.js'
import {shift,forecast} from '../lib/planning.mjs'

const field='w-full min-w-0 block mt-1 border rounded-xl p-3 bg-white text-base'
const rub=n=>n.toLocaleString('ru-RU')+' ₽'
export default function EventPlanning({edit,day,count,setCount,step,setStep,slots,setSlots,when,setWhen,rows,prices,setPrices,scheduled}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const [fill,adjust]=useState(75)
 const preview=rows.map(r=>({...r,price:prices[r.id]||r.price}))
 const totals=forecast(preview,fill,count)
 return <section className="bg-white rounded-2xl p-4 sm:p-6 border border-border mb-6 grid gap-4 min-w-0 text-sm">
  <h2 className="text-lg font-bold">{t('Планирование','Банақшагирӣ')}</h2>
  {!edit&&<div className="grid gap-3 sm:grid-cols-2">
   <label>{t('Количество событий','Шумораи чорабиниҳо')}
    <select className={field} value={count} onChange={e=>setCount(Number(e.target.value))}>
     {Array.from({length:12},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
    </select>
   </label>
   {count>1&&<label>{t('Повторять','Такрор')}
    <select className={field} value={step} onChange={e=>setStep(Number(e.target.value))}>
     {[[0,t('Выбрать даты и время','Интихоби сана ва вақт')],[1,t('Каждый день','Ҳар рӯз')],[7,t('Каждую неделю','Ҳар ҳафта')],[14,t('Каждые 2 недели','Ҳар 2 ҳафта')],[28,t('Каждые 4 недели','Ҳар 4 ҳафта')]].map(([v,l])=><option key={v} value={v}>{l}</option>)}
    </select>
   </label>}
  </div>}
  {count>1&&<>
   <p>{t('Каждая дата станет отдельной афишей. Сроки тарифов и публикации сдвигаются вместе с датой события.','Ҳар сана эълони ҷудогона мешавад. Муҳлати нархҳо ва нашр бо санаи чорабинӣ тағйир меёбад.')}</p>
   {step===0?<fieldset className="grid gap-3">
    <legend>{t('Первый сеанс задан выше. Добавьте остальные по порядку.','Сана ва вақти аввал дар боло аст. Дигарҳоро бо навбат илова кунед.')}</legend>
    {Array.from({length:count-1},(_,i)=><label key={i} className="min-w-0">
      {t('Сеанс','Намоиш')} {i+2}
      <input className={field} type="datetime-local" value={slots[i]||''} min={i?slots[i-1]:day?day+'T00:00':undefined}
       onChange={e=>{const next=slots.slice();next[i]=e.target.value;setSlots(next)}}/>
    </label>)}
   </fieldset>:<div className="flex flex-wrap gap-2">{day?Array.from({length:count},(_,i)=><span key={i} className="rounded-full bg-cream px-3 py-1">{shift(day,i*step).split('-').reverse().join('.')}</span>):t('Укажите первую дату','Санаи аввалро нависед')}</div>}
  </>}
  <label className="min-w-0">{t('Публикация после одобрения, МСК','Нашр пас аз тасдиқ, вақти Москва')}
   <input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)} className={field}/>
  </label>
  <p>{t('Без даты афиша появится сразу после одобрения. Если проверка затянется, публикация состоится после одобрения до начала события.','Бе сана эълон фавран пас аз тасдиқ нашр мешавад. Ҳангоми таъхир нашр пас аз тасдиқ то оғози чорабинӣ сурат мегирад.')}</p>
  {scheduled&&<strong>{t('Сохранение изменений отменяет прежнее одобрение. Отправьте афишу на проверку заново.','Сабти тағйирот тасдиқи пешинаро бекор мекунад. Эълонро дубора фиристед.')}</strong>}
  {rows.some(r=>r.id&&!r.archived)&&<div className="grid gap-3">
   <strong>{t('Изменение цен через модерацию','Тағйири нархҳо пас аз санҷиш')}</strong>
   {rows.filter(r=>r.id&&!r.archived).map(r=><label key={r.id} className="break-words">{r.name} · {rub(Number(r.price))}
    {r.sold>0?<span> · {t('Есть продажи','Фурӯш дорад')}</span>:<input className={field} type="number" min="1" max="1000000" placeholder={r.price} value={prices[r.id]??''} onChange={e=>setPrices({...prices,[r.id]:e.target.value})}/>}
   </label>)}
   <small>{t('При наличии заказов или активных броней цена защищена. Пустое поле оставляет текущую цену.','Агар фармоиш ё банди фаъол бошад, нарх ҳифз мешавад. Майдони холӣ нархро нигоҳ медорад.')}</small>
  </div>}
  {totals.capacity>0&&<div className="rounded-xl bg-[#103e39] text-white p-4 grid gap-2">
   <label>{t('Прогноз выручки при заполнении','Пешбинии даромад ҳангоми пуршавӣ')} · {fill}%
    <input className="w-full block mt-3 accent-teal" type="range" min="0" max="100" step="5" value={fill} onChange={e=>adjust(Number(e.target.value))}/>
   </label>
   <output className="font-bold text-2xl break-words">{rub(totals.expected)}</output>
   <p>{t('Мест','Ҷойҳо')} · {totals.capacity} · {t('При 100%','Бо 100%')} · {rub(totals.gross)}</p>
   <small>{t('По всем выбранным датам и тарифам до скидок, комиссий и возвратов.','Барои ҳамаи санаҳо ва нархҳо пеш аз тахфифҳо, комиссия ва баргардониҳо.')}</small>
  </div>}
 </section>
}

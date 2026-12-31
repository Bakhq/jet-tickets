import {useState} from 'react'
import {useLanguage,tajikLabel} from '../lib/language.js'

const colors=['#116459','#8a4523','#4f477d','#305988','#7a3656']
const money=n=>n.toLocaleString('ru-RU')+' ₽'
export function SeatEditor({layout,setLayout,tiers}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 return <section className="mb-6 bg-white rounded-2xl border border-border p-5 min-w-0">
  <label className="font-bold flex gap-2 items-center">
   <input type="checkbox" checked={!!layout.columns}
    onChange={e=>setLayout(e.target.checked?{columns:10,aisle:true}:{columns:0,aisle:false})}/>
   {t('Показать схему зала','Намоиши нақшаи толор')}
  </label>
  {!!layout.columns&&<>
   <p className="text-sm my-3">{t('Каждый тариф начинается с нового ряда. Количество мест берётся из тарифа. Проверьте соответствие реальному залу перед отправкой.','Ҳар тариф аз қатори нав оғоз мешавад. Шумораи ҷойҳо аз тариф гирифта мешавад. Пеш аз фиристодан нақшаро бо толор муқоиса кунед.')}</p>
   <div className="flex flex-wrap gap-4 items-center my-3">
    <label>{t('Мест в ряду','Ҷой дар қатор')}
     <select aria-label={t('Мест в ряду','Ҷой дар қатор')} className="ml-2 border p-2 rounded-lg" value={layout.columns} onChange={e=>setLayout({...layout,columns:Number(e.target.value)})}>
      {Array.from({length:29},(_,i)=><option key={i}>{i+2}</option>)}
     </select>
    </label>
    <label><input type="checkbox" checked={layout.aisle} onChange={e=>setLayout({...layout,aisle:e.target.checked})}/> {t('Центральный проход','Роҳрави марказӣ')}</label>
   </div>
   <SeatMap layout={layout} tiers={tiers} preview/>
  </>}
 </section>
}

export default function SeatMap({tiers=[],layout,preview=false,booking}){
 const {lang}=useLanguage()
 if(!layout?.columns)return null
 const groups=tiers.filter(r=>!r.archived&&Number.isInteger(+r.price)&&+r.price>0&&+r.price<=1000000&&Number.isInteger(+r.capacity)&&+r.capacity>0&&+r.capacity<=1000000)
 if(!groups.length)return preview?<p role="status">{lang==='tg'?'Нарх ва шумораи ҷойҳоро ворид кунед.':'Укажите цену и количество мест в тарифе.'}</p>:null
 return <Seats key={JSON.stringify([layout,groups])} booking={booking} groups={groups} layout={layout} tj={lang==='tg'}/>
}

function Seats({groups,layout,tj,booking}){
 const t=(ru,tg)=>tj?tg:ru
 const [chosen,select]=useState([])
 const [page,go]=useState(0)
 const columns=layout.columns
 const perPage=10
 let count=0
 const sectors=groups.map((tier,index)=>{
  const first=count+1
  count+=Math.ceil(Number(tier.capacity)/columns)
  return {...tier,first,last:count,color:colors[index%colors.length]}
 })
 const rows=Array.from({length:Math.min(perPage,count-page*perPage)},(_,i)=>page*perPage+i+1)
 const name=(row,pos)=>t('Ряд','Қатор')+' '+row+' · '+t('место','ҷой')+' '+pos
 const toggle=seat=>select(old=>old.some(s=>s.id===seat.id)?old.filter(s=>s.id!==seat.id):[...old,seat])
 return <section className="my-5 min-w-0 max-w-full rounded-2xl border border-border bg-white p-3 sm:p-5" aria-label={t('Схема зала','Нақшаи толор')}>
  <h3 className="font-bold text-lg">{t('Схема зала','Нақшаи толор')}</h3>
  <p className="text-sm text-muted-2 my-2">{booking?t('Выберите до 10 мест. Серые места недоступны. Бронь действует до 10 минут.','То 10 ҷой интихоб кунед. Ҷойҳои хокистарӣ дастрас нестанд. Муҳлати банд то 10 дақиқа аст.'):t('Выберите места для расчёта. Это предварительный просмотр без бронирования. Свободные места не отображаются.','Барои ҳисоб ҷойҳоро интихоб кунед. Ин танҳо пешнамоиш аст. Ҷойҳо банд намешаванд ва мавҷудияти онҳо нишон дода намешавад.')}</p>
  <ul className="grid gap-1 my-4 text-sm">
   {sectors.map(g=><li key={g.first} className="flex flex-wrap items-center gap-2">
    <span className="rounded-full w-3 h-3" style={{backgroundColor:g.color}}/>
    <strong className="break-all">{tj?tajikLabel(g.name):g.name}</strong> · {money(Number(g.price))} · {t('Ряды','Қаторҳо')} {g.first}–{g.last}
   </li>)}
  </ul>
  <div className="mx-auto w-4/5 text-center bg-[#103f39] text-white py-2 rounded-t-[50%] mb-4 text-sm">{t('Сцена','Саҳна')}</div>
  <div className="overflow-x-auto pb-2" tabIndex={0} role="group" aria-label={t('Места по рядам','Ҷойҳо аз рӯи қатор')}>
   <div className="w-max mx-auto grid gap-2">
    {rows.map(row=>{
     const g=sectors.find(s=>s.last>=row)
     const length=Math.min(columns,g.capacity-(row-g.first)*columns)
     return <div key={row} className="flex items-center gap-1">
      <span className="text-xs sticky left-0 bg-white w-10 text-center tabular-nums">{row}</span>
      {Array.from({length},(_,i)=>{
       const id=row+'-'+(i+1),label=name(row,i+1)
       const pressed=chosen.some(s=>s.id===id)
       const price=Number(g.price)
       const limit=booking?.inventory.find(r=>r.tier===g.id)
       const blocked=booking&&!pressed&&(!limit||limit.taken.includes(id)||chosen.length>=10||chosen.filter(s=>s.tier===g.id).length>=limit.remaining)
       return <button type="button" key={id} disabled={booking?.busy||blocked} aria-pressed={pressed} aria-label={label+' · '+ (tj?tajikLabel(g.name):g.name) +' · '+money(price)}
        style={{backgroundColor:blocked?'#c5c8ca':pressed?'#70edcc':g.color,color:blocked?'#404449':pressed?'#102f2b':'white',marginLeft:layout.aisle&&i===Math.ceil(columns/2)?20:0}}
        className="h-10 w-10 rounded-t-xl rounded-b-md text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-1"
        onClick={()=>toggle({id,row,pos:i+1,price,tier:g.id})}>{pressed?'✓':i+1}</button>
      })}
     </div>
    })}
   </div>
  </div>
  {count>perPage&&<div className="flex flex-wrap justify-between gap-2 my-3">
   <button type="button" disabled={!page} className="disabled:opacity-40" onClick={()=>go(page-1)}>← {t('Назад','Қафо')}</button>
   <span>{rows[0]}–{rows.at(-1)} / {count}</span>
   <button type="button" disabled={rows.at(-1)===count} className="disabled:opacity-40" onClick={()=>go(page+1)}>{t('Далее','Баъд')} →</button>
  </div>}
  <div className="flex flex-wrap gap-2 my-3">
   {chosen.map(s=><button type="button" className="border rounded-lg py-1 px-2 text-sm" key={s.id} onClick={()=>toggle(s)}>{name(s.row,s.pos)} ×</button>)}
  </div>
  <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3">
   <strong role="status">{t('Выбрано','Интихоб шуд')} · {chosen.length} · {money(chosen.reduce((sum,s)=>sum+s.price,0))}</strong>
   {!!chosen.length&&<button type="button" className="underline" onClick={()=>select([])}>{t('Очистить','Тоза кардан')}</button>}
  </div>
  {booking&&<button type="button" className="primary-action mt-4 disabled:opacity-50" disabled={booking.busy||!chosen.length}
   onClick={()=>booking.hold(chosen.map(({row,pos,price,tier})=>({row,pos,price,tier})))}>{t('Забронировать','Банд кардан')}</button>}
 </section>
}

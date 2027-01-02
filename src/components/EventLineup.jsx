import {Link} from 'react-router-dom'
import {eventDate,useLanguage} from '../lib/language.js'
import {timing,placeKey,placeUrl} from '../lib/lineup.js'
import {Stock} from './Program.jsx'

function duration(minutes,tj){
 const h=Math.floor(minutes/60),m=minutes%60
 const hour=tj?'соат':h===1||h===21?'час':[2,3,4,22,23].includes(h)?'часа':'часов'
 return [h&&h+' '+hour,m&&m+(tj?' дақ':' мин')].filter(Boolean).join(' ')
}

export default function EventLineup({event,dates,paused}){
 const {lang,t}=useLanguage(),tj=lang==='tg'
 const info=timing(event)
 const multiple=dates.some(e=>e.id!==event.id)
 const details=[
  [tj?'Оғоз':'Начало',event.time],
  [tj?'Анҷом':'Окончание',info?.end],
  [tj?'Давомнокӣ':'Длительность',info&&duration(info.minutes,tj)],
  [tj?'Синну сол':'Возраст',event.ageRating]
 ].filter(([,v])=>v)
 return <section className="mb-7 grid gap-4">
  {multiple&&<>
   <h2 className="text-xl font-bold">{tj?'Сана ва вақт':'Даты и сеансы'}</h2>
   <div className="grid gap-2">{dates.map(e=>
    <Link key={e.id} to={'/events/'+e.id} aria-current={e.id===event.id?'page':undefined}
     className={'flex flex-wrap justify-between items-center gap-2 rounded-2xl border p-4 '+(e.id===event.id?'bg-[#e6f4eb] border-[#145148]':'bg-white border-border hover:shadow-md')}>
     <div><strong>{eventDate(e,lang)} · {e.time}</strong><p>{e.city} · {e.venue}</p></div>
     <div>{e.freeRegistrationEnabled?t('Бесплатная регистрация'):e.priceFrom>0?
       (e.tiers.length>1?(tj?'аз ':'от '):'')+e.priceFrom.toLocaleString('ru-RU')+' ₽':t('Подробнее')}
       <Stock event={e} lang={lang}/></div>
     <span>{e.id===event.id?(tj?'Интихоб шуд':'Выбрано'):'↗'}</span>
    </Link>)}</div>
  </>}
  {details.length>0&&<dl className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-[#f2f7f4] p-4">
    {details.map(([label,value])=><div key={label}><dt className="text-sm text-muted-2">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
  </dl>}
  {!multiple&&<Stock event={event} lang={lang} paused={paused}/>}
  {event.status==='active'&&placeKey(event)&&<Link className="inline-action" to={placeUrl(event)}>{tj?'Ҷадвали макон':'Расписание площадки'} ↗</Link>}
 </section>
}

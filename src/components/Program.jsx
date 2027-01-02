import {useConcertSale} from '../lib/useConcertSale.js'
import {useState} from 'react'
import {Link} from 'react-router-dom'
import {dateKey} from '../lib/discovery.js'
import {byDay,daysInMonth,shiftMonth,remaining} from '../lib/program.js'
import './Program.css'

function format(key,lang,opts) {
  return new Date(key+'T12:00:00Z').toLocaleDateString(lang==='tg'?'tg-TJ':'ru-RU',{...opts,timeZone:'UTC'})
}
const longDay={weekday:'long',day:'numeric',month:'long',year:'numeric'}
export function Stock({event,lang,paused=false}) {
  const n=remaining(event), tg=lang==='tg'
  if(n===null)return null
  if(paused&&n>0){
    const places=event.tiers.filter(t=>!t.archived).reduce((sum,t)=>sum+t.capacity,0)
    return <span className="jp-stock">{tg?'Ғунҷоиш':'Вместимость'} · {places}</span>
  }
  const label=n===0?(tg?'Чиптаҳо тамом шуданд':'Билетов нет'):
    event.holdsEnabled?(tg?'Фурӯхта нашудааст (бо брон)':'Не продано, включая брони'):
    (tg?'Чипта боқӣ монд':'Осталось билетов')
  return <span className={'jp-stock'+(n<=5?' jp-low':'')}>{label}{n>0?' · '+n:''}</span>
}
export function ProgramTools({events,date,change,schedule,lang}) {
  const tg=lang==='tg', today=dateKey(), current=today.slice(0,7)
  const exact=/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T12:00:00Z'))
  const [month,setMonth]=useState(exact?date.slice(0,7):current)
  const [open,setOpen]=useState(false)
  const groups=byDay(events)
  const last=events.at(-1)?.rawDate.slice(0,7)||current
  return <section className="jp">
    <div className="jp-bar">
      <div className="jp-tabs">
        <button aria-pressed={!schedule} onClick={()=>change('view','')}>{tg?'Кортҳо':'Карточки'}</button>
        <button aria-pressed={schedule} onClick={()=>change('view','schedule')}>{tg?'Ҷадвал':'Расписание'}</button>
      </div>
      <button aria-expanded={open} onClick={()=>setOpen(!open)}>{tg?'Тақвим':'Календарь'} {open?'−':'+'}</button>
      {exact&&<button onClick={()=>change('date','')}>{format(date,lang,{day:'numeric',month:'long',year:'numeric'})} ×</button>}
    </div>
    {open&&<div className="jp-calendar">
      <div className="jp-month">
        <button disabled={month<=current} aria-label={tg?'Моҳи гузашта':'Предыдущий месяц'} onClick={()=>setMonth(shiftMonth(month,-1))}>←</button>
        <strong aria-live="polite">{format(month+'-01',lang,{month:'long',year:'numeric'})}</strong>
        <button disabled={month>=last} aria-label={tg?'Моҳи оянда':'Следующий месяц'} onClick={()=>setMonth(shiftMonth(month,1))}>→</button>
      </div>
      <div className="jp-days">
        {(tg?'Дш Сш Чш Пш Ҷм Шб Яш':'Пн Вт Ср Чт Пт Сб Вс').split(' ').map(d=><small key={d}>{d}</small>)}
        {daysInMonth(month).map((day,i)=>{
          if(!day)return <span key={i}/>
          const n=groups.get(day)?.length||0
          return <button key={day} disabled={!n||day<today} aria-current={day===today?'date':undefined}
            aria-label={format(day,lang,longDay)+(tg?', чорабиниҳо ':', событий ')+n}
            aria-pressed={date===day} onClick={()=>change('date',date===day?'':day)}>
            {Number(day.slice(-2))}{n>0&&<small>{n}</small>}
          </button>
        })}
      </div>
      <small>{tg?'Рақами хурд шумораи чорабиниҳоро нишон медиҳад.':'Маленькая цифра показывает число событий.'}</small>
      {last>month&&<button className="jp-next" onClick={()=>setMonth(events.find(e=>e.rawDate.slice(0,7)>month).rawDate.slice(0,7))}>{tg?'Моҳи оянда бо чорабиниҳо':'Следующий месяц с событиями'} →</button>}
    </div>}
  </section>
}
export function Schedule({events,lang,t}) {
  const concert='bakhrom-kodir-kvartirnik-2027'
  const open=useConcertSale(events.some(e=>e.id===concert)?concert:null)
  return <div className="jp-list">{Array.from(byDay(events),([day,rows])=>
    <section key={day}><h2>{format(day,lang,longDay)}</h2>
      {rows.map(e=><Link className="jp-row" key={e.id} to={'/events/'+e.id}>
        <time dateTime={day+(e.time?'T'+e.time:'')}>{e.time||'—'}</time>
        <div><strong>{e.title}</strong><small>{[e.city,e.venue].filter(Boolean).join(' · ')}</small></div>
        <div>{e.freeRegistrationEnabled?t('Бесплатная регистрация'):e.priceFrom>0?
          <>{e.tiers?.length>1?(lang==='tg'?'аз ':'от '):''}{e.priceFrom.toLocaleString('ru-RU')} ₽
          {remaining(e)!==0&&<small>{e.id===concert?(open?(lang==='tg'?'Харидани чипта':'Купить билет'):(lang==='tg'?'Фурӯш муваққатан баста аст':'Продажи временно закрыты')):(lang==='tg'?'Фурӯш ҳанӯз оғоз нашудааст':'Продажи ещё не открыты')}</small>}
          <Stock event={e} lang={lang} paused={e.id===concert&&!open}/></>:t('Подробнее о событии')}</div>
        <span aria-hidden="true">↗</span>
      </Link>)}
    </section>)}</div>
}

import SalesReport from './SalesReport.jsx'
import ChannelAnalytics from './ChannelAnalytics.jsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { workspaceAnalytics, summarizeWorkspace, WORKSPACE_STATUSES } from '../lib/workspace.js'
const n = v => Number(v).toLocaleString('ru-RU')
const date = v => v ? v.split('-').reverse().join('.') : '—'
export default function WorkspaceAnalytics({admin=false, revision=0}) {
  const {user}=useAuth()
  const [period,setPeriod]=useState(30),[selected,setSelected]=useState(''),[status,setStatus]=useState('all'),[query,setQuery]=useState(''),[sort,setSort]=useState('views'),[attempt,setAttempt]=useState(0)
  const [result,setResult]=useState(null),[failed,setFailed]=useState(null)
  const key=`${user?.id}:${admin}:${period}:${revision}:${attempt}`
  useEffect(()=>{
    let alive=true
    workspaceAnalytics(period,admin).then(data=>{if(alive)setResult({key,data})}).catch(()=>{if(alive)setFailed(key)})
    return()=>{alive=false}
  },[key,period,admin])
  const data=result?.key===key?result.data:null
  const eventId=data?.events.some(e=>e.id===selected)?selected:''
  const summary=data?summarizeWorkspace(data,eventId):null
  const rows=summary?.events.filter(e=>(status==='all'||e.status===status)&&[e.title,e.city].some(v=>String(v||'').toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b)=>sort==='date'?String(b.event_date||'').localeCompare(String(a.event_date||'')):Number(b[sort])-Number(a[sort])||a.title.localeCompare(b.title,'ru'))||[]
  const max=Math.max(1,...(summary?.trend.map(d=>d.views)||[]))
  return <section className="workspace-analytics" aria-label="Аналитика мероприятий">
    <div className="workspace-heading"><div><h2>Аналитика мероприятий</h2><p>Просмотры афиш, сохранения и бесплатные регистрации</p></div><div className="workspace-period" aria-label="Период просмотров">{[7,30,90].map(d=><button type="button" key={d} aria-pressed={period===d} onClick={()=>setPeriod(d)}>{d} дней</button>)}</div></div>
    {!data ? failed===key?<div className="workspace-empty" role="alert">Не удалось загрузить аналитику. <button className="inline-action" onClick={()=>setAttempt(a=>a+1)}>Повторить</button></div>:<p className="workspace-empty" role="status">Загружаем аналитику…</p>:<>
      <label className="workspace-field">Мероприятие<select aria-label="Мероприятие" value={eventId} onChange={e=>setSelected(e.target.value)}><option value="">Все мероприятия</option>{data.events.map(e=><option key={e.id} value={e.id}>{e.title} · {date(e.event_date)}</option>)}</select></label>
      <div className="workspace-metrics">{[['views','Просмотры за период'],['favorites','Сохранения сейчас'],['registrations','Бесплатные записи сейчас']].map(([field,label])=><div key={field}><span>{label}</span><strong>{n(summary.totals[field])}</strong></div>)}</div>
      {!admin&&<SalesReport key={key} period={period} events={summary.events} trend={summary.trend} start={data.start} end={data.end}/>}
      <ChannelAnalytics records={data.channels} events={summary.events} selected={eventId}/>
      <div className="workspace-chart"><div className="workspace-heading"><div><h3>Динамика просмотров</h3><p>{date(data.start)} — {date(data.end)} · московское время</p></div><strong>{n(summary.totals.views)}</strong></div>
      <div className="workspace-bars" role="img" aria-label={`Просмотры за ${period} дней: ${n(summary.totals.views)}. Максимум за день: ${n(Math.max(0,...summary.trend.map(d=>d.views)))}.`}>{summary.trend.map(d=><div key={d.day} title={`${date(d.day)}: ${n(d.views)}`} style={{height:`${Math.max(1,d.views/max*100)}%`}}/>)}</div><div className="workspace-axis"><span>{date(data.start)}</span><span>{date(data.end)}</span></div><p>Приблизительные открытия страниц, не уникальные посетители. Сохранения и записи — текущие суммы, не за выбранный период.</p></div>
      <div className="workspace-heading"><div><h3>{admin?'Все афиши платформы':'Эффективность моих афиш'}</h3><p>Поиск и сравнение событий</p></div><span>{rows.length} из {summary.events.length}</span></div>
      <div className="workspace-filters"><label className="workspace-field">Поиск<input aria-label="Поиск" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Название или город"/></label><label className="workspace-field">Статус<select aria-label="Статус" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Все статусы</option>{Object.entries(WORKSPACE_STATUSES).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><label className="workspace-field">Сортировка<select aria-label="Сортировка" value={sort} onChange={e=>setSort(e.target.value)}><option value="views">По просмотрам</option><option value="favorites">По сохранениям</option><option value="registrations">По записям</option><option value="date">По дате события</option></select></label></div>
      {rows.length?<div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Афиша</th><th>Статус</th><th>Просмотры</th><th>Сохранения</th><th>Записи</th><th>Действие</th></tr></thead><tbody>{rows.map(e=><tr key={e.id}><td><strong>{e.title}</strong><small>{date(e.event_date)}{e.city?' · '+e.city:''}</small>{e.moderation_note&&e.status==='rejected'&&<small>Причина: {e.moderation_note}</small>}</td><td data-label="Статус"><span className={'workspace-status workspace-status--'+e.status}>{WORKSPACE_STATUSES[e.status]||'Неизвестен'}</span></td><td data-label="Просмотры">{n(e.views)}</td><td data-label="Сохранения">{n(e.favorites)}</td><td data-label="Записи">{n(e.registrations)}</td><td data-label="Действие">{!admin?<Link to={'/organizer/events/'+e.id+'/edit'}>Управлять</Link>:e.status==='active'?<Link to={'/events/'+e.slug}>Открыть</Link>:e.status==='pending_review'?<a href="#moderation-queue">К модерации</a>:'—'}</td></tr>)}</tbody></table></div>:<div className="workspace-empty">{summary.events.length?'Нет афиш по выбранным фильтрам.':'Пока нет мероприятий.'}</div>}
    </>}
  </section>
}


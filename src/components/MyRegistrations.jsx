import { useLanguage, eventDate } from '../lib/language.js'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cancelFreeRegistration, formatEventDate, listMyFreeRegistrations } from '../lib/api.js'
import { dateKey } from '../lib/discovery.js'

export default function MyRegistrations({userId}) {
  const {t,lang} = useLanguage()

  const [rows,setRows]=useState(null)
  const [error,setError]=useState(false)
  const [busy,setBusy]=useState(null)
  const [retry,setRetry]=useState(0)
  useEffect(()=>{
    let active=true
    setRows(null);setError(false)
    listMyFreeRegistrations(userId).then(r=>{if(active)setRows(r)}).catch(()=>{if(active)setError(true)})
    return ()=>{active=false}
  },[userId,retry])
  async function cancel(eventId) {
    if(busy)return
    setBusy(eventId);setError(false)
    try{
      await cancelFreeRegistration(eventId,userId)
      setRows(await listMyFreeRegistrations(userId))
    }catch{setError(true)}finally{setBusy(null)}
  }
  if(error)return <div role="alert" className="p-5 bg-white rounded-xl border border-border">{t('Не удалось загрузить или изменить регистрации.')} <button className="underline" onClick={()=>setRetry(n=>n+1)}>{t('Повторить попытку')}</button></div>
  if(!rows)return <p role="status">{t('Загружаем регистрации…')}</p>
  return <div className="flex flex-col gap-3">
    <p className="text-sm text-muted mb-3">{t('Бесплатные записи на события — отдельно от оплаченных билетов.')}</p>
    {!rows.length && <div className="events-empty"><div><h3>{t('У вас пока нет регистраций')}</h3></div><Link className="secondary-action" to="/catalog?free=1">{t('Найти событие')}</Link></div>}
    {rows.map(row=>{
      const ev=row.events
      const available=ev?.status==='active'&&ev.free_registration_enabled&&ev.event_date>=dateKey()
      return <article key={row.event_id} className="bg-white border border-border rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-xs font-semibold text-teal-deep mb-2">{available?t('Вы зарегистрированы'):ev?.event_date && ev.event_date<dateKey()?t('Событие прошло'):t('Регистрация закрыта')}</p><h3 className="font-bold text-lg">{ev?.slug?<Link to={`/events/${ev.slug}`}>{ev.title} ↗</Link>: t('Событие недоступно')}</h3>{ev&&<p className="text-sm text-muted mt-1">{eventDate({rawDate:ev.event_date,date:formatEventDate(ev.event_date)},lang)} · {ev.city} · {ev.venue}</p>}</div>
        <button className="border border-border-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50" disabled={!!busy} onClick={()=>cancel(row.event_id)}>{t('Отменить регистрацию')}</button>
      </article>
    })}
  </div>
}

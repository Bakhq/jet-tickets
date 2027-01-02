import {dateKey,localDateOffset} from '../lib/discovery.js'
import {useLanguage} from '../lib/language.js'
import {reportRows,downloadReport} from '../lib/eventReport.js'
import Participants from '../components/Participants.jsx'
import OutreachDrafts from '../components/OutreachDrafts.jsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import OrganizerShell from '../components/OrganizerShell.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { listOrganizerEvents, listRefundRequests } from '../lib/api.js'

const STATUS_STYLE = {
  active: { label: 'Активно', text: 'text-teal-deep', bg: 'bg-teal/[0.12]' },
  low: { label: 'Мало мест', text: 'text-amber-text', bg: 'bg-amber-bg' },
  pending_review:{label:'На модерации',text:'text-amber-text',bg:'bg-amber-bg'},
  rejected:{label:'На доработку',text:'text-danger',bg:'bg-danger/10'},
  cancelled:{label:'Отменено',text:'text-muted-2',bg:'bg-[#EDEBE4]'},
  completed:{label:'Завершено',text:'text-muted-2',bg:'bg-[#EDEBE4]'},
  scheduled:{label:'Запланировано',text:'text-teal-deep',bg:'bg-teal/[0.12]'},
  draft: { label: 'Черновик', text: 'text-muted-2', bg: 'bg-[#EDEBE4]' },
}

function StatusBadge({ status }) {
 const {t}=useLanguage()

  const s = STATUS_STYLE[status] || STATUS_STYLE.draft
  return (
    <span className={`text-[11px] font-semibold px-[9px] py-1 rounded-md ${s.text} ${s.bg}`}>
      {t(s.label)}
    </span>
  )
}

export default function Organizer() {
 const {t,lang}=useLanguage()
 const [period,setPeriod]=useState('all')
 const today=dateKey()
 const weekEnd=localDateOffset(6,today)
 const periods=[
   ['all',lang==='tg'?'Ҳамаи санаҳо':'Все даты'],
   ['today',t('Сегодня')],
   ['week',lang==='tg'?'7 рӯзи наздик':'Ближайшие 7 дней'],
   ['future',lang==='tg'?'Дар пеш':'Предстоящие'],
   ['past',lang==='tg'?'Гузашта':'Прошедшие']
 ]
 function inPeriod(event){
   if(period==='all')return true
   if(!event.date||!event.rawDate)return false
   if(period==='past')return event.rawDate<today
   if(period==='today')return event.rawDate===today
   return event.rawDate>=today&&(period!=='week'||event.rawDate<=weekEnd)
 }

  const { user } = useAuth()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError,setLoadError]=useState(false),[retry,setRetry]=useState(0),[filter,setFilter]=useState('all'),[query,setQuery]=useState('')
  const [refundRequests, setRefundRequests] = useState([])

  useEffect(() => {
    if (!user) return
    let active = true
    setLoading(true);setLoadError(false);setEvents([])
    listOrganizerEvents(user.id)
      .then((data) => active && setEvents(data))
      .catch(() => active && setLoadError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [user?.id,retry])

  const [refundError,setRefundError]=useState(false)
  const [refundRetry,retryRefunds]=useState(0)
  useEffect(() => {
    if (!user) return
    let active=true
    setRefundError(false)
    listRefundRequests(user.id)
      .then(data => active && setRefundRequests(data))
      .catch(() => active && setRefundError(true))
    return () => {active=false}
  }, [user?.id,refundRetry])

  const soldEvents = events
  const totalSold = soldEvents.reduce((sum, e) => sum + (e.sold || 0), 0)
  const totalRevenue = soldEvents.reduce((sum, e) => sum + (e.revenue || 0), 0)
  const activeCount = events.filter(e=>['active','low'].includes(e.status)).length
  const draftCount=events.filter(e=>e.status==='draft').length
  const pendingCount=events.filter(e=>e.status==='pending_review').length
  const rejectedCount=events.filter(e=>e.status==='rejected').length
  const [sort,setSort]=useState('date')
  const shown=reportRows(events.filter(e=>inPeriod(e)&&(filter==='all'||(filter==='active'?['active','low'].includes(e.status):e.status===filter))&&e.title.toLowerCase().includes(query.trim().toLowerCase())),sort)
  const published=shown.filter(e=>['active','low'].includes(e.status)&&Number(e.capacity)>0&&e.sold!=null)
  const capacity=published.reduce((n,e)=>n+Number(e.capacity),0)
  const sold=published.reduce((n,e)=>n+Number(e.sold),0)
  const selectedSold=shown.reduce((n,e)=>n+Number(e.sold||0),0)
  const selectedValue=shown.reduce((n,e)=>n+Number(e.revenue||0),0)

  return (
    <OrganizerShell active="dashboard">
      <Link className="secondary-action mb-4" to="/account/transfer-test">{t("Прямой перевод · тест")}</Link>
      <div className="flex items-center justify-between gap-4 flex-wrap mb-6 sm:mb-8">
        <div className="text-xl sm:text-[28px] font-bold tracking-tight text-ink-2">{t("Мои мероприятия")}</div>
        <Link
          to="/organizer/events/new"
          className="bg-teal text-ink font-semibold text-[12.5px] sm:text-sm px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-[10px] hover:opacity-85 transition-opacity"
        >
          {t("+ Создать событие")}
        </Link>
      </div>

      <div className="workspace-intro workspace-overview"><div><h2>{t("Интерес к вашим событиям")}</h2><p>{t("Просмотры за выбранный период, текущие сохранения и бесплатные регистрации.")}</p></div><Link to="/organizer/analytics" className="secondary-action">{t("Открыть аналитику")}</Link></div>
      <p className="text-sm text-muted mb-5">{t("Продажи временно закрыты. Для настройки бесплатной регистрации откройте событие; количество записей видно на его странице.")}</p>
      {user?.id&&<Participants key={user.id}/>}
      <OutreachDrafts key={user?.id} events={events}/>
      {refundError&&<div role="alert" className="mb-5 p-4 bg-white rounded-xl">
        {t("Не удалось загрузить заявки на возврат.")} <button className="underline" onClick={()=>retryRefunds(n=>n+1)}>{t("Повторить загрузку заявок")}</button>
      </div>}
      {refundRequests.length > 0 && (
        <div className="bg-white border border-amber-text/30 rounded-2xl overflow-hidden mb-6 sm:mb-7">
          <div className="px-5 sm:px-6 py-4 border-b border-border flex items-center gap-2.5">
            <span className="text-[15px] font-semibold text-ink-2">{t("Запросы на возврат")}</span>
            <span className="text-[11px] font-semibold text-amber-text bg-amber-bg px-[9px] py-1 rounded-md">
              {refundRequests.length}
            </span>
          </div>
          {refundRequests.map((r) => (
            <div key={r.id} className="px-5 py-3 text-sm text-muted">{r.eventTitle} · Заказ №{r.orderNumber} — обратитесь в поддержку для обработки.</div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-muted py-8 text-center">{t("Загружаем данные…")}</div>
      ) : loadError ? <div role="alert" className="events-empty"><h2>{t("Не удалось загрузить мероприятия")}</h2><button className="secondary-action" onClick={()=>setRetry(n=>n+1)}>{t("Повторить")}</button></div> : (
        <>
          {/* STAT CARDS — real numbers only. There used to be a "growth vs
              last period" percentage and a "view conversion" figure here;
              both were fixed placeholder numbers with no data behind them
              (no page-view tracking exists yet), so they're gone rather than
              left showing a fake trend. */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 mb-6 sm:mb-7">
            <div className="bg-white border border-border rounded-[13px] sm:rounded-2xl p-3.5 sm:p-5">
              <div className="text-[11.5px] sm:text-[13px] text-muted mb-2 sm:mb-2.5">{t("Исторические продажи")}</div>
              <div className="text-xl sm:text-2xl font-bold text-ink-2">{totalSold.toLocaleString('ru-RU')}</div>
            </div>
            <div className="bg-white border border-border rounded-[13px] sm:rounded-2xl p-3.5 sm:p-5">
              <div className="text-[11.5px] sm:text-[13px] text-muted mb-2 sm:mb-2.5">{t("Продано по текущим ценам")}</div>
              <div className="text-xl sm:text-2xl font-bold text-ink-2">
                {totalRevenue.toLocaleString('ru-RU')} ₽
              </div>
            </div>
            <div className="bg-white border border-border rounded-[13px] sm:rounded-2xl p-3.5 sm:p-5">
              <div className="text-[11.5px] sm:text-[13px] text-muted mb-2 sm:mb-2.5">{t("Активных событий")}</div>
              <div className="text-xl sm:text-2xl font-bold text-ink-2">{activeCount}</div>
            </div>
          </div>

          {events.length>0&&<div className="bg-white border border-border rounded-2xl p-4 sm:p-5 mb-6">
            <div className="flex flex-wrap gap-2 mb-4 text-sm">
              <button onClick={()=>setFilter('all')} aria-pressed={filter==='all'} className="secondary-action">{t("Все:")} {events.length}</button>
              <button onClick={()=>setFilter('draft')} aria-pressed={filter==='draft'} className="secondary-action">{t("Черновики:")} {draftCount}</button>
              {events.some(e=>e.status==='scheduled')&&<button aria-pressed={filter==='scheduled'} onClick={()=>setFilter('scheduled')} className="secondary-action">{t("Запланировано:")} {events.filter(e=>e.status==='scheduled').length}</button>}
              <button aria-pressed={filter==='pending_review'} onClick={()=>setFilter('pending_review')} className="secondary-action">{t("На модерации:")} {pendingCount}</button>
              <button aria-pressed={filter==='rejected'} onClick={()=>setFilter('rejected')} className="secondary-action">{t("На доработку:")} {rejectedCount}</button>
            </div>
            <fieldset className="mb-4 min-w-0">
              <legend className="font-semibold mb-2">{lang==='tg'?'Санаи чорабинӣ':'Дата мероприятия'}</legend>
              <div className="flex flex-wrap gap-2 text-sm">
                {periods.map(([key,label])=><button type="button" className="secondary-action" key={key}
                  aria-pressed={period===key} onClick={()=>setPeriod(key)}
                  style={period===key?{background:'#07554b',color:'white'}:undefined}>{label}</button>)}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2"><label className="community-search">{t("Поиск по названию")}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Название мероприятия")}/></label><label className="community-search">{t("Статус")}<select className="w-full border border-border-2 rounded-xl p-3 bg-white" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t("Все события")}</option><option value="active">{t("Опубликованные")}</option><option value="low">{t("Мало мест")}</option><option value="scheduled">{t("Запланировано")}</option><option value="pending_review">{t("На модерации")}</option><option value="rejected">{t("На доработку")}</option><option value="draft">{t("Черновики")}</option><option value="completed">{t("Завершённые")}</option><option value="cancelled">{t("Отменённые")}</option></select></label></div>
            <div className="flex flex-wrap gap-3 items-center mt-4">
              <select aria-label={t("Сортировка событий")} className="max-w-full border border-border rounded-xl p-3 bg-white text-ink-2" value={sort} onChange={e=>setSort(e.target.value)}>
                <option value="date">{t("По дате")}</option><option value="sold">{t("Сначала больше продаж")}</option><option value="remaining">{t("Сначала меньше мест")}</option>
              </select>
              <button className="secondary-action" onClick={()=>{setRetry(n=>n+1);retryRefunds(n=>n+1)}}>{t("Обновить")}</button>
              <button disabled={!shown.length} className="secondary-action disabled:opacity-50" onClick={()=>downloadReport(shown,STATUS_STYLE)}>{t("Скачать CSV")}</button>
            </div>
            <p role="status" className="mt-4 font-semibold">{t("Событий —")} {shown.length} · Продано билетов — {selectedSold} · По текущим ценам — {selectedValue.toLocaleString('ru-RU')} ₽</p>
            {capacity>0&&<div className="my-3">
              <label className="block text-sm">
                {lang==='tg'?'Ҳиссаи ҷойҳои фурӯхташуда дар чорабиниҳои нашршуда':'Доля проданных мест на опубликованных событиях'} · {sold} / {capacity} ({Math.round(100*sold/capacity)}%)
                <progress className="block w-full mt-2 h-2" style={{accentColor:'#098274'}} value={sold} max={capacity}/>
              </label>
            </div>}
            <p className="text-sm text-muted mt-1">{t("В отчёт входят события по выбранным фильтрам. Остаток мест рассчитан без временных резервов. Сумма может отличаться от фактических поступлений.")}</p>
          </div>}
          {(query||filter!=='all'||period!=='all')&&<div className="flex flex-wrap gap-3 mb-4 items-center"><span role="status">{t("Найдено:")} {shown.length}</span>{shown.length>0&&<button className="inline-action" onClick={()=>{setFilter('all');setQuery('');setPeriod('all')}}>{t("Сбросить фильтры")}</button>}</div>}
          {events.length === 0 ? (
            <div className="bg-white border border-border rounded-2xl p-8 text-center text-sm text-muted">
              {t("У вас пока нет событий.")}{' '}
              <Link to="/organizer/events/new" className="text-teal-deep font-semibold">
                {t("Создать первое →")}
              </Link>
            </div>
          ) : !shown.length ? <div className="events-empty"><h3>{t("Нет событий по выбранным фильтрам")}</h3><button className="secondary-action" onClick={()=>{setFilter('all');setQuery('');setPeriod('all')}}>{t("Сбросить фильтры")}</button></div> : (
            <>
              {/* EVENTS: table on desktop, cards on mobile */}
              <div className="bg-white border border-border rounded-2xl overflow-hidden hidden lg:block">
                <div className="px-6 py-5 border-b border-border text-[15px] font-semibold text-ink-2">
                  Мои события
                </div>
                <div className="grid grid-cols-[2fr_1fr_1fr_1fr_0.8fr_0.8fr] px-6 py-3.5 text-xs font-semibold tracking-wide uppercase text-muted border-b border-border">
                  <div>Событие</div>
                  <div>Дата</div>
                  <div>Продано</div>
                  <div>Выручка</div>
                  <div>{t("Статус")}</div>
                  <div />
                </div>
                {shown.map((ev) => (
                  <div
                    key={ev.eventId}
                    className="grid grid-cols-[2fr_1fr_1fr_1fr_0.8fr_0.8fr] items-center px-6 py-4 border-b border-[#F0EEE6] last:border-0 hover:bg-[#FAF9F6] transition-colors"
                  >
                    <Link to={["active","low"].includes(ev.status) ? `/events/${ev.eventId}` : `/organizer/events/${ev.eventId}/edit`} className="text-sm font-semibold text-ink-2 hover:underline">{ev.title} ↗</Link>
                    <div className="text-[13px] text-muted-2">{ev.date ?? '—'}<Publication event={ev}/></div>
                    <div className="text-[13px] text-muted-2">
                      {ev.sold != null ? `${ev.sold} / ${ev.capacity}` : '—'}
                    </div>
                    <div className="text-[13px] font-semibold text-ink-2">
                      {ev.revenue != null ? `${ev.revenue.toLocaleString('ru-RU')} ₽` : '—'}
                    </div>
                    <div>
                      <StatusBadge status={ev.status} />
                    </div>
                    <div>
                      <Link
                        to={`/organizer/events/${ev.eventId}/edit`}
                        className="text-[13px] font-semibold text-teal-deep"
                      >
                        {ev.status === 'draft' ? 'Продолжить' : 'Управлять'}
                      </Link>
                      <CopyEvent event={ev}/>
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:hidden">
                <div className="text-[15px] font-semibold text-ink-2 mb-3.5">Мои события</div>
                <div className="flex flex-col gap-3">
                  {shown.map((ev) => (
                    <div key={ev.eventId} className="bg-white border border-border rounded-[13px] p-4">
                      <div className="flex items-center justify-between mb-2.5">
                        <Link to={["active","low"].includes(ev.status) ? `/events/${ev.eventId}` : `/organizer/events/${ev.eventId}/edit`} className="text-sm font-semibold text-ink-2 hover:underline">{ev.title} ↗</Link>
                        <StatusBadge status={ev.status} />
                      </div>
                      <Publication event={ev}/>
                      <div className="text-xs text-muted-2 mb-2">
                        {ev.date ? `${ev.date} · ${ev.sold} / ${ev.capacity} продано` : 'Дата в редакторе'}
                      </div>
                      <CopyEvent event={ev}/>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-ink-2">
                          {ev.revenue != null ? `${ev.revenue.toLocaleString('ru-RU')} ₽` : '—'}
                        </span>
                        <Link
                          to={`/organizer/events/${ev.eventId}/edit`}
                          className="text-[12.5px] font-semibold text-teal-deep"
                        >
                          {ev.status === 'draft' ? 'Продолжить →' : 'Управлять →'}
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </OrganizerShell>
  )
}


function CopyEvent({event}){
 const {t}=useLanguage()

 return <Link className="block text-sm underline py-2" to={'/organizer/events/new?copy='+event.eventId}>{t("Создать копию")}</Link>
}
function Publication({event}){
 const {t}=useLanguage()

 return event.publishAt&&<p className="text-xs text-teal-deep">{t("Публикация")} · {new Date(event.publishAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'})} МСК</p>
}

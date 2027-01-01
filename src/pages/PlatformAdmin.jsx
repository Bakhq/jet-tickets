import PaymentHub from '../components/PaymentHub.jsx'
import {useLanguage} from '../lib/language.js'
import {FeedbackQueue} from '../components/AudienceFeedback.jsx'
import ConcertTransfer from '../components/ConcertTransfer.jsx'
import SeatMap from '../components/SeatMap.jsx'
import AdminTelegram from '../components/AdminTelegram.jsx'
import AdminPro from '../components/AdminPro.jsx'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import WorkspaceAnalytics from '../components/WorkspaceAnalytics.jsx'
import AdminTicketPrices from '../components/AdminTicketPrices.jsx'
import {useAuth} from '../context/AuthContext.jsx'
import {platformStats,listModerationEvents,decideEvent,listPriceEvents,setAdminTicketPrice} from '../lib/platform.js'
const METRICS=[['active_events','Предстоящие события'],['pending_events','Афиши на модерации'],['pending_organizers','Заявки организаторов'],['artists','Опубликованные артисты'],['views_30d','Просмотры за 30 дней'],['favorites','Сохранения в аккаунтах'],['registrations','Бесплатные регистрации']]
function ReviewCard({event,busy,onDecision,onPricing,pricingEvent}){
 const {t}=useLanguage()

 const [reason,setReason]=useState(''),[reject,setReject]=useState(false)
 return <article className="platform-review">
 {event.cover_image_url&&<img src={event.cover_image_url} alt="Обложка афиши" loading="lazy"/>}
 <div className="min-w-0"><span className="platform-tag">{t("На рассмотрении")}</span><h3>{event.title}</h3><p>{event.category} · {event.event_date} · {event.event_time?.slice(0,5)}</p><p>{[event.city,event.venue,event.address,event.age_rating].filter(Boolean).join(' · ')}</p><p className="whitespace-pre-wrap">{event.description||'Описание не добавлено'}</p><p>Бесплатная регистрация: {event.free_registration_enabled?'включена':'нет'}.</p>
 {event.publish_at&&<p>Публикация после одобрения · {new Date(event.publish_at).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</p>}
 {event.price_requests?.map((r,i)=><p key={i} className="font-bold break-words">Новая цена · {pricingEvent?.ticket_tiers?.find(t=>t.id===r?.id)?.name||'Тариф'} · {Number(r?.previous)} → {Number(r?.price)} ₽</p>)}
 {event.holds_enabled&&<p>Запрошена бронь до 10 минут без оплаты.</p>}
 <SeatMap layout={{columns:event.seat_columns,aisle:event.seat_aisle}} preview
   tiers={event.tier_plan?.length?event.tier_plan:[...(pricingEvent?.ticket_tiers||[])].sort((a,b)=>a.sort_order-b.sort_order)}/>
 {!!event.tier_plan?.length&&<div className="my-3 break-words"><strong>К утверждению вместе с афишей · МСК</strong>
 {event.tier_plan.map((r,i)=><p key={i}>{r.name} · {r.price} ₽ · {r.capacity} мест · {r.start.replace('T',' ')||'без даты начала'} — {r.end.replace('T',' ')||'без даты окончания'}</p>)}</div>}
 {pricingEvent&&!event.tier_plan?.length&&!event.free_registration_enabled&&<p>Стоимость билета: <strong>{pricingEvent.ticket_tiers?.length?pricingEvent.ticket_tiers.map(t=>t.name+' — '+Number(t.price).toLocaleString('ru-RU')+' ₽').join(' · '):'Не назначена'}</strong> <a className="inline-action" href="#ticket-prices" onClick={()=>onPricing(event.id)}>{t("Назначить цену")}</a></p>}
 <div className="flex flex-wrap gap-2 mt-4"><button className="primary-action" disabled={busy||reject} onClick={()=>onDecision(event,'active','')}>{event.publish_at?'Одобрить с учётом расписания':event.tier_plan?.length?'Утвердить тарифы и опубликовать':'Одобрить и опубликовать'}</button><button className="secondary-action" disabled={busy} onClick={()=>setReject(x=>!x)}>{reject?t('Отмена'):t('Отклонить')}</button></div>
 {reject&&<form className="culture-form" onSubmit={e=>{e.preventDefault();onDecision(event,'rejected',reason)}}><label>{t("Причина отклонения")}<textarea required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label><button className="secondary-action" disabled={busy||!reason.trim()}>{t("Отправить на доработку")}</button></form>}
 </div></article>
}
export default function PlatformAdmin(){const {user}=useAuth();return <AdminWorkspace key={user?.id}/>}
function AdminWorkspace(){
 const {t}=useLanguage()

 const {user}=useAuth()
 const [selectedPriceEvent,setSelectedPriceEvent]=useState(''),[priceFeedback,setPriceFeedback]=useState(null)
 const [city,setCity]=useState(''),[category,setCategory]=useState(''),[missing,setMissing]=useState(false)
 const [queueQuery,setQueueQuery]=useState(''),[queueOrder,setQueueOrder]=useState('oldest')
 const [state,setState]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{let active=true;Promise.all([platformStats(),listModerationEvents(),listPriceEvents()]).then(([stats,events,priceEvents])=>{if(active)setState({stats,events,priceEvents})}).catch(()=>{if(active){setState(null);setError('Не удалось загрузить данные. Проверьте права доступа.')}});return()=>{active=false}},[retry,user?.id])
 async function decide(event,status,reason){if(busy)return;setBusy(true);setError('');setNotice('');try{await decideEvent(event,status,reason);setNotice(status==='active'&&event.publish_at?'Афиша одобрена. Публикация по расписанию.':status==='active'?'Афиша опубликована.':'Афиша возвращена организатору.');setRetry(x=>x+1)}catch{setError('Не удалось сохранить решение. Возможно, афиша изменилась. Обновите список.')}finally{setBusy(false)}}
 async function savePrice(event,tier,price){if(busy)return;setBusy(true);setError('');setNotice('');setPriceFeedback(null);try{await setAdminTicketPrice(event,tier,price);setState(null);setPriceFeedback({message:'Цена билета сохранена.'});setRetry(x=>x+1)}catch(err){setPriceFeedback({error:true,message:err.code==='55000'?'Тариф связан с оформленными заказами и защищён от изменения.':err.code==='40001'?'Цена или событие изменились. Обновите список.':'Не удалось сохранить цену. Проверьте права и состояние события.'})}finally{setBusy(false)}}
 const candidates=state?.events||[]
 const queue=candidates.filter(e=>(!city||e.city===city)&&(!category||e.category===category)&&(!missing||!e.cover_image_url)&&[e.title,e.city,e.category].some(v=>String(v||'').toLowerCase().includes(queueQuery.trim().toLowerCase())))
 if(queueOrder==='soon')queue.sort((a,b)=>String(a.event_date||'9999').localeCompare(String(b.event_date||'9999')))
 if(queueOrder==='newest')queue.reverse()
 return <div className="jet-discovery min-h-screen flex flex-col"><Header/><main className="discovery-section catalog-main flex-1 platform-admin">
 <section className="community-hero"><div><h1>{t("Управление Jetūna")}</h1><p>{t("Афиша, модерация и статистика культурной платформы. Продажи отключены.")}</p></div><div className="flex flex-wrap gap-2"><a href="#ticket-prices" className="primary-action">{t("Цены билетов")}</a><Link to="/admin/moderation" className="primary-action">{t("Артисты и организаторы ↗")}</Link></div></section>
 <Link className="secondary-action mb-4" to="/account/transfer-test">{t("Прямой перевод · тест")}</Link>
 <ConcertTransfer admin/>
 <AdminTelegram/>
 {error&&<p role="alert" className="mt-4">{error} <button className="inline-action" onClick={()=>{setError('');setRetry(x=>x+1)}}>{t("Обновить")}</button></p>}
 {notice&&<p role="status" className="mt-4">{notice}</p>}
 {!state&&!error?<p role="status" className="mt-6">{t("Загрузка…")}</p>:state&&<>
 <div className="section-heading mt-8"><div><h2>{t("Состояние платформы")}</h2><p>Фактические данные; просмотры приблизительные, без идентификации посетителей.</p></div><button className="secondary-action" disabled={busy} onClick={()=>setRetry(x=>x+1)}>{t("Обновить")}</button></div>
 <div className="platform-metrics">{METRICS.map(([key,label])=><div key={key}><span>{t(label)}</span><strong>{Number(state.stats?.[key]||0).toLocaleString('ru-RU')}</strong></div>)}</div>
 <AdminPro events={state.priceEvents} busy={busy} setBusy={setBusy} refresh={()=>setRetry(x=>x+1)} revision={retry}/>
 {import.meta.env.VITE_PAYMENT_HUB_SANDBOX==="true"&&<PaymentHub admin events={state.priceEvents}/>}
 <div id="moderation-queue" className="section-heading mt-10"><div><h2>{t("Афиши на модерации")}</h2><p>{t("События появляются в публичной афише только после одобрения.")}</p></div></div>
 <div className="workspace-filters"><label className="workspace-field">{t("Поиск по заявкам")}<input placeholder={t("Название, город или категория")} value={queueQuery} onChange={e=>setQueueQuery(e.target.value)}/></label><label className="workspace-field">{t("Порядок")}<select value={queueOrder} onChange={e=>setQueueOrder(e.target.value)}><option value="oldest">{t("Сначала ранние")}</option><option value="newest">{t("Сначала новые")}</option><option value="soon">{t("Ближайшие по дате")}</option></select></label>
 <label className="workspace-field">{t("Город")}<select value={city} onChange={e=>setCity(e.target.value)}><option value="">{t("Все города")}</option>{[...new Set(candidates.map(e=>e.city).filter(Boolean))].sort().map(v=><option key={v}>{v}</option>)}</select></label>
 <label className="workspace-field">{t("Категория")}<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">{t("Все категории")}</option>{[...new Set(candidates.map(e=>e.category).filter(Boolean))].sort().map(v=><option key={v}>{v}</option>)}</select></label></div>
 <div className="flex flex-wrap gap-4 items-center my-4">
 <label><input type="checkbox" checked={missing} onChange={e=>setMissing(e.target.checked)}/> {t("Только без обложки")}</label>
 <span role="status">{t("Найдено ·")} {queue.length} / {candidates.length}</span>
 <button className="secondary-action" onClick={()=>{setCity('');setCategory('');setMissing(false);setQueueQuery('');setQueueOrder('oldest')}}>{t("Сбросить фильтры")}</button></div>
 {queue.length?queue.map(e=><ReviewCard key={e.id} event={e} busy={busy} onDecision={decide} pricingEvent={state.priceEvents.find(p=>p.id===e.id)} onPricing={setSelectedPriceEvent}/>):<div className="events-empty"><h3>{candidates.length?t('Нет заявок по поиску'):t('Нет заявок на рассмотрении')}</h3></div>}
 <AdminTicketPrices events={state.priceEvents} selectedId={selectedPriceEvent} onSelect={id=>{setSelectedPriceEvent(id);setPriceFeedback(null)}} busy={busy} onSave={savePrice} feedback={priceFeedback} onReload={()=>{setPriceFeedback(null);setRetry(x=>x+1)}}/>
 </>}
 <FeedbackQueue/>
 <div className="mt-10"><WorkspaceAnalytics admin revision={retry}/></div>
 </main><Footer/></div>
}

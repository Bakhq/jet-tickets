import {useState} from 'react'

const priceFormat=value=>Number(value).toLocaleString('ru-RU')+' ₽'
const sortedTiers=event=>[...(event.ticket_tiers||[])].sort((a,b)=>a.sort_order-b.sort_order)

function PriceForm({event,tier,busy,onSave}){
 const [value,setValue]=useState(tier?String(tier.price):'')
 const amount=Number(value)
 const locked=Boolean(tier?.sold)
 const valid=/^\d+$/.test(value)&&Number.isSafeInteger(amount)&&amount>=1&&amount<=1000000
 return <form className="admin-price-row" onSubmit={e=>{e.preventDefault();if(valid&&!locked&&!busy)onSave(event,tier,amount)}}>
  <div><strong>{tier?.name||'Входной билет'}</strong><p>{tier?priceFormat(tier.price):'Цена ещё не назначена'}{locked?' · Есть проданные билеты':''}</p></div>
  <label className="workspace-field">Цена билета, ₽<input type="number" inputMode="numeric" min="1" max="1000000" step="1" required disabled={locked||busy} value={value} onChange={e=>setValue(e.target.value)}/></label>
  <button className="primary-action" type="submit" disabled={busy||locked||!valid||amount===tier?.price}>{tier?'Сохранить цену':'Назначить цену'}</button>
 </form>
}

export default function AdminTicketPrices({events,selectedId,onSelect,busy,onSave,feedback,onReload}){
 const event=events.find(e=>e.id===selectedId)||events[0]
 const tiers=event?sortedTiers(event):[]
 return <section id="ticket-prices" className="admin-prices mt-10">
  <div className="section-heading"><div><h2>Цены билетов</h2><p>Назначайте стоимость участия до открытия продаж.</p></div></div>
  {feedback&&<p role={feedback.error?"alert":"status"} className="mb-3">{feedback.message} {feedback.error&&<button className="inline-action" onClick={onReload}>Обновить</button>}</p>}
  {event?<div className="workspace-chart">
   <label className="workspace-field">Мероприятие для назначения цены<select value={event.id} onChange={e=>onSelect(e.target.value)} disabled={busy}>
    {events.map(e=><option value={e.id} key={e.id}>{e.title} · {e.event_date} · {e.status==='pending_review'?'На модерации':'Опубликовано'}</option>)}
   </select></label>
   {event.free_registration_enabled?<p className="mt-4">Бесплатное участие. Назначение платной цены недоступно.</p>:<>
    {tiers.length?tiers.map(tier=><PriceForm key={event.id+':'+tier.id+':'+event.moderation_revision} event={event} tier={tier} busy={busy} onSave={onSave}/>):<PriceForm key={event.id+':new:'+event.moderation_revision} event={event} busy={busy} onSave={onSave}/>}
    <p className="mt-3">Цена не запускает продажу. Тарифы с историей заказов защищены от изменения; новый тариф создаётся с нулевой доступностью.</p>
   </>}
  </div>:<div className="workspace-empty">Нет предстоящих опубликованных событий или афиш на модерации.</div>}
 </section>
}

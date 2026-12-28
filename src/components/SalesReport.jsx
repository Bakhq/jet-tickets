import {useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'
import {workbook} from '../lib/workbook.mjs'

const fmt=v=>v.toLocaleString('ru-RU')
const label=e=>e.title+' · '+(e.event_date||'Без даты')
const blank=()=>({qty:0,revenue:0,orders:0,checked:0,issued:0,admitted:0})
function summarize(data,events,trend){
 const days=new Map(trend.map(({day})=>[day,{day,...blank()}]))
 const byId=new Map(events.map(e=>[e.id,{...blank(),...e}]))
 const total=blank(),tiers=new Map()
 for(const row of [...data.daily,...data.tiers,...data.guests]){
  const event=byId.get(row.event_id)
  if(!event)continue
  const day=days.get(row.day)
  for(const key of Object.keys(total)){
   const value=Number(row[key]||0)
   total[key]+=value
   event[key]+=value
   if(day)day[key]+=value
  }
  if(row.qty){
   const key=JSON.stringify([event.id,row.tier_id,row.name])
   const tier=tiers.get(key)||{event,name:row.name||'Без названия',qty:0}
   tier.qty+=Number(row.qty)
   tiers.set(key,tier)
  }
 }
 return {total,events:[...byId.values()].sort((a,b)=>b.revenue-a.revenue),days:[...days.values()],tiers:[...tiers.values()].sort((a,b)=>b.qty-a.qty)}
}
function Grid({rows}){
 return <div className="workspace-table-wrap"><table className="workspace-table"><thead><tr>{rows[0].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.slice(1).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{typeof v==='number'?fmt(v):v}</td>)}</tr>)}</tbody></table></div>
}
export default function SalesReport({period,start,end,events,trend}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 async function load(){
  setBusy(true)
  try{
   const r=await supabase.rpc('sales_report',{p_days:period})
   if(r.error||r.data?.start!==start||r.data?.end!==end||![r.data.daily,r.data.guests,r.data.tiers].every(Array.isArray))throw Error()
   setData(r.data)
  }catch{setError(true)}finally{setBusy(false)}
 }
 if(!events.length)return null
 if(!data)return <div className="workspace-heading"><div><h3>Продажи и посещаемость</h3><p>Сравнение событий, тарифы и Excel · {period} дн.</p></div>
 {error&&<span role="alert">Не удалось загрузить отчёт. Если наступил новый день, обновите страницу.</span>}
 <button type="button" className="primary-action" disabled={busy} onClick={load}>{busy?'Загрузка…':error?'Повторить загрузку':'Открыть отчёт'}</button></div>
 const {total,days,events:list,tiers}=summarize(data,events,trend)
 const comparison=[['Событие','Билеты','Выручка, ₽','Заказы','На входе, заказы','Приглашения','Прошли гости'],...list.map(e=>[label(e),e.qty,e.revenue,e.orders,e.checked,e.issued,e.admitted])]
 const ranking=[['Событие','Тариф','Билеты','Доля продаж, %'],...tiers.map(t=>[label(t.event),t.name,t.qty,Math.round(t.qty*1000/total.qty)/10])]
 const daily=[['Дата МСК','Билеты','Выручка, ₽','Заказы'],...days.map(d=>[d.day,d.qty,d.revenue,d.orders])]
 function download(){
  const url=URL.createObjectURL(workbook([['Мероприятия',comparison],['По дням',daily],['Тарифы',ranking],['Период',[['С даты МСК','По дату МСК'],[start,end],['Гости за всё время'],['Выручка без сбора'],['Только оплаченные заказы']]]]))
  const a=document.createElement('a')
  a.href=url
  a.download='Jetuna-'+start+'-'+end+'.xlsx'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 return <section aria-label="Продажи и посещаемость" className="grid gap-4 min-w-0">
 <div className="workspace-heading"><div><h3>Продажи и посещаемость</h3><p>{start} — {end} · МСК</p></div><button className="primary-action" onClick={download}>Скачать Excel</button></div>
 <p>Учитываются оплаченные заказы по дате создания, без сервисного сбора. Возвраты и заявки на возврат исключены.</p>
 {!total.orders&&<p>За период нет оплаченных заказов.</p>}
 {Object.entries({qty:'Продано билетов',revenue:'Выручка, ₽'}).map(([key,title])=>{
  const max=Math.max(1,...days.map(d=>d[key]))
  return <div className="workspace-chart" key={key}><div className="workspace-heading"><h3>{title}</h3><strong>{fmt(total[key])}</strong></div>
  <div className="workspace-bars" role="img" aria-label={title+' по дням'}>{days.map(d=><div key={d.day} title={d.day+' · '+fmt(d[key])} style={{height:d[key]/max*100+'%',opacity:d[key]?1:0}}/>)}</div>
  <div className="workspace-axis"><span>{start}</span><span>{end}</span></div></div>
 })}
 <details><summary className="cursor-pointer">Данные по дням</summary><Grid rows={daily}/></details>
 <h3>Отметки на входе</h3>
 <p>Заказы за период · {total.checked} из {total.orders}. Одна отметка на весь заказ, включая групповые.</p>
 <p>Гости за всё время · {total.admitted} из {total.issued} выданных приглашений. Бесплатные регистрации без отметки входа не учитываются.</p>
 <h3>Сравнение мероприятий</h3><Grid rows={comparison}/>
 <h3>Популярность тарифов</h3>{tiers.length?<Grid rows={ranking}/>:<p>Пока нет продаж по тарифам.</p>}
 </section>
}

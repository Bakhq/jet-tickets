import Attendance from './Attendance.jsx'
import {useState,useEffect,useRef} from 'react'
import {useLanguage} from '../lib/language.js'
import {supabase} from '../lib/supabaseClient.js'
import {download} from '../lib/downloadCsv.js'

const stamp=value=>value?new Date(value).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'}):''
const day=r=>r.event_date?.split('-').reverse().join('.')||''
const entry=r=>r.source==='free'?'unknown':r.entered?'yes':'no'
const pageSize=25

export default function Participants(){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const [open,show]=useState(false)
 return <section className="bg-white border border-border rounded-2xl p-5 mb-6 min-w-0">
  <button className="font-bold text-left" aria-expanded={open} onClick={()=>show(!open)}>
   {open?'▾ ':'▸ '}{t('Покупатели и гости','Харидорон ва меҳмонон')}
  </button>
  {open&&<Directory key={lang} t={t}/>}
 </section>
}

function Directory({t}){
 const loaded=useRef(-1)
 const [auto,toggle]=useState(false),[updated,stampUpdate]=useState(0)
 const [rows,set]=useState(null),[retry,reload]=useState(0)
 const [filters,change]=useState({}),[page,move]=useState(0),[person,focus]=useState('')
 useEffect(()=>{
  let alive=true,timer
  async function load(){
   try{
    const {data,error}=await supabase.rpc('participant_list')
    if(error||!Array.isArray(data))throw Error()
    if(alive){
     loaded.current=retry
     set(data)
     stampUpdate(Date.now())
    }
   }catch{if(alive){toggle(false);set(false)}}
   if(alive&&auto)timer=setTimeout(poll,60000)
  }
  function poll(){
   if(document.hidden)timer=setTimeout(poll,60000)
   else load()
  }
  if(loaded.current!==retry)load()
  else if(auto)timer=setTimeout(poll,60000)
  return ()=>{alive=false;clearTimeout(timer)}
 },[retry,auto])
 const refresh=()=>{toggle(false);set(null);focus('');move(0);reload(x=>x+1)}
 if(rows===null)return <p role="status">{t('Загрузка…','Боргирӣ…')}</p>
 if(!rows)return <button className="block underline" onClick={refresh}>{t('Ошибка загрузки. Повторить','Хатои боргирӣ. Такрор кардан')}</button>
 const types={order:t('Покупатели','Харидорон'),free:t('Бесплатные регистрации','Сабтҳои ройгон'),guest:t('Гости','Меҳмонон')}
 const entries={yes:t('Вход отмечен','Вуруд сабт шуд'),no:t('Без отметки','Бе қайд'),unknown:t('Вход не отслеживается','Вуруд пайгирӣ намешавад')}
 const states={paid:t('Оплачен','Пардохт шуд'),refund_requested:t('Запрошен возврат','Дархости баргардонӣ'),refunded:t('Возврат выполнен','Баргардонида шуд'),registered:t('Регистрация','Сабт'),invited:t('Приглашение','Даъват')}
 const events=Object.fromEntries(rows.map(r=>[r.event_id,r.title+' · '+day(r)]))
 const name=r=>r.label||'#'+r.person.slice(0,10)
 const query=(filters.query||'').trim().toLowerCase()
 const result=rows.filter(r=>person?r.person===person:
  (!filters.event||filters.event===r.event_id)&&(!filters.type||filters.type===r.source)&&
  (!filters.entry||filters.entry===entry(r))&&(!filters.state||filters.state===r.state)&&
  [name(r),r.reference,r.title,r.person].some(s=>s?.toLowerCase().includes(query)))
 const current=Math.min(page,Math.max(0,Math.ceil(result.length/pageSize)-1))
 const update=(k,v)=>{move(0);change({...filters,[k]:v})}
 const input='min-w-0 w-full border rounded-xl p-2 text-sm bg-white'
 const select=(key,label,options)=><select className={input} aria-label={label} value={filters[key]||''} onChange={e=>update(key,e.target.value)}>
  <option value="">{label}</option>
  {Object.entries(options).map(([v,text])=><option key={v} value={v}>{text}</option>)}
 </select>
 const exportList=()=>download(new Date().toISOString().slice(0,10),[
  [t('Имя или код','Ном ё рамз'),t('Событие','Чорабинӣ'),t('Дата','Сана'),t('Тип','Навъ'),t('Заказ','Фармоиш'),t('Количество','Миқдор'),t('Статус','Ҳолат'),t('Запись (МСК)','Сабт (Москва)'),t('Вход','Вуруд'),t('Время входа (МСК)','Вақти вуруд (Москва)')],
  ...result.map(r=>[name(r),r.title,day(r),types[r.source],r.reference,r.quantity,states[r.state],stamp(r.recorded),entries[entry(r)],stamp(r.entered)])
 ],'participants')
 const jump=value=>{toggle(false);move(0);focus(value)}
 return <div className="mt-4">
  <p className="text-sm text-muted mb-3">{t('Одна строка — один заказ, приглашение или регистрация. Время московское. Список не заменяет проверку билета.','Ҳар сатр як фармоиш, даъват ё сабт аст. Вақти Москва. Рӯйхат санҷиши чиптаро иваз намекунад.')}</p>
  {person?<button className="underline" onClick={()=>jump('')}>{t('← К результатам','← Ба натиҷаҳо')}</button>:<>
   <div className="grid gap-2 sm:grid-cols-2">
    <input type="search" className={input+' sm:col-span-2'} aria-label={t('Поиск участников','Ҷустуҷӯи иштирокчиён')} placeholder={t('Имя, код, заказ или событие','Ном, рамз, фармоиш ё чорабинӣ')} value={filters.query||''} onChange={e=>update('query',e.target.value)}/>
    {select('event',t('Все мероприятия','Ҳамаи чорабиниҳо'),events)}
    {select('type',t('Все категории участников','Ҳамаи гурӯҳҳо'),types)}
    {select('entry',t('Все отметки входа','Ҳамаи қайдҳои вуруд'),entries)}
    {select('state',t('Все статусы записей','Ҳамаи ҳолатҳои сабт'),states)}
   </div>
   <div className="flex flex-wrap gap-4 py-2">
    <button className="underline" onClick={()=>{change({});move(0)}}>{t('Сбросить фильтры','Тоза кардани филтрҳо')}</button>
    <button className="underline" onClick={refresh}>{t('Обновить список','Нав кардани рӯйхат')}</button>
   </div>
  <Attendance rows={result} t={t} updated={updated} auto={auto} toggle={toggle} event={events[filters.event]||t('Все мероприятия','Ҳамаи чорабиниҳо')}/>
  </>}
  <div className="flex items-center justify-between flex-wrap gap-2 py-3">
   <strong role="status">{person?t('История','Таърих'):t('Записей','Сабтҳо')} — {result.length} · {t('Отметок входа','Қайдҳои вуруд')} — {result.filter(r=>r.entered).length}</strong>
   <button className="secondary-action" disabled={!result.length} onClick={exportList}>{t('Список CSV','Рӯйхати CSV')}</button>
  </div>
  {!result.length&&<p>{t('Записей не найдено.','Сабт ёфт нашуд.')}</p>}
  {result.slice(current*pageSize,(current+1)*pageSize).map((r,i)=><article key={i} className="border-t py-3 text-sm break-words">
   <strong>{name(r)} {r.reference&&'· '+r.reference}</strong>
   <p>{events[r.event_id]} {r.quantity>1&&' × '+r.quantity}</p>
   <p>{states[r.state]} · {stamp(r.recorded)}</p>
   <p className={r.entered?'text-teal font-bold':''}>{entries[entry(r)]} {stamp(r.entered)}</p>
   {!person&&r.source!=='guest'&&<button className="underline py-2" onClick={()=>jump(r.person)}>{r.source==='order'?t('История заказов и входов','Таърихи фармоишҳо ва вуруд'):t('История регистраций','Таърихи сабтҳо')}</button>}
  </article>)}
  {result.length>pageSize&&<div className="flex gap-3 justify-center">
   <button disabled={!current} onClick={()=>move(current-1)}>{t('Назад','Қафо')}</button>
   <span>{current+1} / {Math.ceil(result.length/pageSize)}</span>
   <button disabled={(current+1)*pageSize>=result.length} onClick={()=>move(current+1)}>{t('Далее','Баъд')}</button>
  </div>}
 </div>
}

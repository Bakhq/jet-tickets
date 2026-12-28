import {useEffect,useRef,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'
import {useLanguage} from '../lib/language.js'
import {setSeo} from '../lib/seo.js'
import {helpTopics,lookup,compose,supportEmail} from '../lib/help.js'

const field='w-full min-w-0 bg-white rounded-xl border border-border p-3 mt-1 text-base font-normal'
export default function Help(){
 const {lang}=useLanguage()
 const tr=(ru,tg)=>lang==='tg'?tg:ru
 const [params]=useSearchParams()
 const topics=helpTopics(lang)
 const [query,search]=useState('')
 const [choice,choose]=useState('')
 const [event,setEvent]=useState('')
 const [order,setOrder]=useState('')
 const [message,setMessage]=useState('')
 const [status,setStatus]=useState('')
 const select=useRef(null), preview=useRef(null)
 const options=[...topics,{id:'other',title:tr('Другой вопрос','Саволи дигар')}]
 const topic=options.find(x=>x.id===(choice||params.get('topic')))||options.at(-1)
 const result=lookup(topics,query)
 const draft=compose(lang,topic,event,order,message)
 const title=tr('Помощь зрителям','Кумак ба тамошобинон')
 const lead=tr('Билеты, регистрация и вопросы по заказам.','Чиптаҳо, сабти ном ва саволҳо оид ба фармоиш.')
 useEffect(()=>{setSeo('/help',title+' — Jetūna',lead)},[title,lead])
 useEffect(()=>{setStatus('')},[draft.body])
 async function copy(){
  try{await navigator.clipboard.writeText(draft.body);setStatus(tr('Текст скопирован','Матн нусхабардорӣ шуд'))}
  catch{preview.current?.focus();preview.current?.select();setStatus(tr('Скопируйте выделенный текст вручную.','Матни интихобшударо дастӣ нусхабардорӣ кунед.'))}
 }
 return <StaticPage lang={lang} title={title} lead={lead}>
  <nav className="grid gap-3 sm:grid-cols-3" aria-label={title}>
   {[topics[0],topics[2],topics[4]].map(x=><Link className="flex items-center justify-between gap-2 rounded-2xl bg-[#103f39] p-4 text-white font-semibold hover:underline" key={x.id} to={x.path}>{x.action}<span aria-hidden="true">↗</span></Link>)}
  </nav>
  <section>
   <h2 className="text-xl font-semibold">{tr('Чем помочь?','Чӣ кумак лозим аст?')}</h2>
   <label className="block my-3">{tr('Поиск по вопросам','Ҷустуҷӯи саволҳо')}
    <input className={field} type="search" value={query} onChange={e=>search(e.target.value)} placeholder={tr('Например, PDF или возврат','Масалан, PDF ё пардохт')}/>
   </label>
   <p role="status" className="text-sm mb-3">{result.length?tr('Найдено','Ёфт шуд')+' · '+result.length:tr('Нет совпадений. Напишите нам ниже.','Чизе ёфт нашуд. Дар поён ба мо нависед.')}</p>
   {query&&<button className="underline mb-3" onClick={()=>search('')}>{tr('Очистить поиск','Тоза кардан')}</button>}
   {result.map(x=><details key={x.id} open={result.length===1||params.get('topic')===x.id} className="border-b border-border">
    <summary className="py-4 cursor-pointer font-semibold">{x.title}</summary>
    <p className="mb-4 leading-relaxed">{x.answer}</p>
    <div className="flex flex-wrap gap-4 mb-5 text-teal-deep">
     <Link className="underline" to={x.path}>{x.action} ↗</Link>
     <button className="underline" onClick={()=>{choose(x.id);select.current?.focus()}}>{tr('Задать вопрос','Савол додан')}</button>
    </div>
   </details>)}
  </section>
  <section className="grid grid-cols-1 gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-border min-w-0">
   <h2 className="text-xl font-semibold">{tr('Написать в поддержку','Ба дастгирӣ нависед')}</h2>
   <p>{tr('Подготовьте письмо. Проверьте текст и отправьте его из своей почты или скопируйте для мессенджера.','Мактубро омода кунед. Матнро санҷед ва аз почтаи худ фиристед ё барои паёмрасон нусхабардорӣ кунед.')}</p>
   <p className="bg-[#fff4dd] rounded-xl p-3 text-sm">{tr('Не указывайте пароли, данные карты, коды из СМС и QR-код билета.','Рамзҳо, маълумоти корт, рамзи СМС ва QR-коди чиптаро нанависед.')}</p>
   <label className="min-w-0">{tr('Тема','Мавзӯъ')}
    <select ref={select} className={field} value={topic.id} onChange={e=>choose(e.target.value)}>{options.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select>
   </label>
   <label>{tr('Событие и дата','Чорабинӣ ва сана')}<input className={field} maxLength={100} value={event} onChange={e=>setEvent(e.target.value)}/></label>
   <label>{tr('Номер заказа, если есть','Рақами фармоиш, агар бошад')}<input className={field} maxLength={35} placeholder="JET-51004" value={order} onChange={e=>setOrder(e.target.value)}/></label>
   <label>{tr('Что произошло?','Чӣ рӯй дод?')}<textarea className={field} rows={3} maxLength={500} value={message} onChange={e=>setMessage(e.target.value)}/></label>
   <label>{tr('Текст письма','Матни мактуб')}<textarea className={field+' bg-stone-50'} readOnly ref={preview} rows={5} value={draft.body}/></label>
   <p className="break-all">{supportEmail}</p>
   <div className="flex flex-wrap gap-3">
    <a className="primary-action" href={draft.url}>{tr('Открыть почту','Кушодани почта')} ↗</a>
    <button className="secondary-action" onClick={copy}>{tr('Скопировать текст','Нусха гирифтан')}</button>
   </div>
   <span role="status">{status}</span>
   <Link className="underline" to="/contacts">{tr('Телефон, Telegram и WhatsApp','Телефон, Telegram ва WhatsApp')} ↗</Link>
  </section>
 </StaticPage>
}

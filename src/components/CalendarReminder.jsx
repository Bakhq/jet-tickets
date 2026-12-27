import {useState} from 'react'
import {downloadEventIcs} from '../lib/calendar.js'
import {useLanguage} from '../lib/language.js'

export default function CalendarReminder({event}){
 const [minutes,set]=useState(60)
 const [notice,show]=useState('')
 const {lang}=useLanguage(),tg=lang==='tg'
 return <section className="mb-6 rounded-2xl p-4 bg-[#e8f4ef] text-ink" lang={lang}>
   {event.time&&<label className="block font-semibold">{tg?'Ёдрас кардан':'Напомнить о мероприятии'}
     <select className="block w-full bg-white text-base font-normal p-3 mt-2 rounded-xl" value={minutes} onChange={e=>{set(Number(e.target.value));show('')}}>
       <option value="1440">{tg?'Як рӯз пеш':'За сутки'}</option>
       <option value="180">{tg?'3 соат пеш':'За 3 часа'}</option>
       <option value="60">{tg?'Як соат пеш':'За час'}</option>
       <option value="30">{tg?'30 дақиқа пеш':'За 30 минут'}</option>
       <option value="0">{tg?'Бе ёдрасӣ':'Без напоминания'}</option>
     </select>
   </label>}
   <button className="secondary-action my-3" onClick={()=>{
     try{downloadEventIcs(event,event.time?minutes:0);show(tg?'Файлро дар тақвим кушоед.':'Откройте скачанный файл .ics в календаре.')}
     catch{show(tg?'Хатои боргирӣ':'Не удалось скачать файл календаря.')}
   }}>{tg?'Ба тақвим илова кардан':'Добавить в мой календарь'}</button>
   <p role="status" className="text-sm">{notice|| (tg?'Файли .ics-ро кушоед ва ёдрасиро дар тақвим санҷед.':'Откройте файл .ics, сохраните событие и проверьте напоминание в своём календаре.')}</p>
 </section>
}

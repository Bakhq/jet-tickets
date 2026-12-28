import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import {dateKey} from '../lib/discovery.js'
import {listEvents} from '../lib/api.js'
import {useLanguage} from '../lib/language.js'
import {categoryImage} from '../lib/editorial.js'
import './PremiumPlus.css'

export default function Archive(){
 const {t,lang}=useLanguage()
 const [rows,setRows]=useState(null),[city,setCity]=useState(''),[year,setYear]=useState(''),[error,fail]=useState(false),[retry,reload]=useState(0)
 useEffect(()=>{
   let live=true
   listEvents().then(events=>{
     if(live)setRows(events.filter(e=>e.status==='active'&&e.moderationRevision>0&&e.rawDate<dateKey()).reverse())
   }).catch(()=>{if(live)fail(true)})
   return ()=>{live=false}
 },[retry])
 const visible=(rows||[]).filter(e=>(!city||e.city===city)&&e.rawDate.startsWith(year))
 return <div className="jet-discovery min-h-screen">
  <Header/>
  <main className="discovery-section plus-archive" lang={lang}>
   <p>{t('Прошедшие события')}</p><h1>{t('Архив событий')}</h1>
   {error?<button className="secondary-action" onClick={()=>{fail(false);reload(n=>n+1)}}>{lang==='tg'?'Бойгонӣ бор нашуд. Дубора санҷед':'Не удалось загрузить архив. Повторить'}</button>:!rows?<p role="status">…</p>:!rows.length?
    <div className="events-empty"><div><h2>{t('В архиве пока нет событий')}</h2>
      <p>{lang==='tg'?'Пас аз анҷоми чорабиниҳо эълонҳои тасдиқшуда дар ин ҷо пайдо мешаванд.':'Здесь появятся афиши прошедших мероприятий, одобренных редакцией.'}</p></div><Link to="/catalog" className="primary-action">{t('Смотреть афишу')} ↗</Link></div>:
    <>
     <div className="plus-select">
      <label>{t('Город')}<select value={city} onChange={e=>setCity(e.target.value)}><option value="">{t('Все города')}</option>{[...new Set(rows.map(e=>e.city))].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>{t('Год')}<select value={year} onChange={e=>setYear(e.target.value)}><option value="">{t('Все годы')}</option>{[...new Set(rows.map(e=>e.rawDate.slice(0,4)))].map(x=><option key={x}>{x}</option>)}</select></label>
      <button onClick={()=>{setCity('');setYear('')}}>{t('Сбросить фильтры')}</button>
     </div>
     <p role="status">{t('Найдено')} · {visible.length}</p>
      {!visible.length&&<p role="status">{lang==='tg'?'Шаҳр ё соли дигарро интихоб кунед.':'За этот год в выбранном городе событий нет. Измените город или год.'}</p>}
     <div className="plus-past">{visible.map(e=><Link key={e.id} to={'/events/'+e.id}>
      <img alt="" loading="lazy" src={e.coverImageUrl||categoryImage(e.category)}/>
      <div>{e.date} · {e.city}<h2>{e.title} ↗</h2></div>
     </Link>)}</div>
    </>}
  </main><Footer/>
 </div>
}

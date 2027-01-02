import {useEffect} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'
import {Schedule} from '../components/Program.jsx'
import {useUpcomingEvents} from '../lib/useUpcomingEvents.js'
import {searchFor} from '../lib/discovery.js'
import {venues,placeUrl} from '../lib/lineup.js'
import {useLanguage,eventDate} from '../lib/language.js'
import {setSeo} from '../lib/seo.js'

export default function Venues(){
 const {lang,t}=useLanguage(), tj=lang==='tg'
 const [params,setParams]=useSearchParams()
 const key=params.get('place'),q=params.get('q')||''
 const {events,error,loading,retry}=useUpcomingEvents()
 const list=venues(events),place=list.find(p=>p.key===key)
 const metro=p=>p?.address&&/^(м\.\s*|метро\s+)/iu.test(p.name)
 const display=p=>metro(p)?p.address:p?.name
 const title=display(place)||(tj?'Маконҳо':'Площадки')
 const match=searchFor(q)
 const visible=list.filter(p=>match(p.city,p.name,p.address,...p.events.map(e=>e.title)))
 const address=place&&[place.city,metro(place)?place.name:place.address].filter(Boolean).join(' · ')
 useEffect(()=>{setSeo('/venues',title+' — Jetūna',address||title)},[title,address])
 return <StaticPage lang={lang} title={title} lead={address||(tj?'Маконҳои чорабиниҳои наздик':'Где пройдут ближайшие события')}>
  <div className="flex flex-wrap gap-3">
   <Link className="secondary-action" to="/catalog">{t('Афиша')}</Link>
   <Link className="secondary-action" to="/venue-desk">{tj?'Утоқи макон':'Кабинет площадки'}</Link>
   {key&&<Link className="secondary-action" to={'/venues'+(q?'?'+new URLSearchParams({q}):'')}>{tj?'Ҳамаи маконҳо':'Все площадки'}</Link>}
   {place&&<a className="secondary-action" target="_blank" rel="noopener noreferrer" href={'https://yandex.ru/maps/?text='+encodeURIComponent([place.city,place.address||place.name].join(', '))}>{tj?'Дар харита':'На карте'} ↗</a>}
  </div>
  {loading?<p role="status">{t('Загружаем события')}</p>:error?<div role="alert">{t('Не удалось загрузить события')} <button className="secondary-action" onClick={retry}>{t('Повторить попытку')}</button></div>:
   key?place?<Schedule events={place.events} t={t} lang={lang}/>:<p>{tj?'Ҳоло чорабиние дар ин макон нест.':'На этой площадке пока нет предстоящих событий.'}</p>:
   <>
    <label className="grid gap-2">{tj?'Шаҳр, макон ё чорабинӣ':'Город, площадка или событие'}
     <input type="search" className="rounded-xl border p-3 bg-white" value={q} onChange={e=>setParams(e.target.value?{q:e.target.value}:{},{replace:true})}/>
    </label>
    <p role="status">{t('Найдено')} · {visible.length}</p>
    {visible.map(p=><Link className="block rounded-2xl bg-white border border-border p-5 hover:shadow-md break-words" key={p.key} to={placeUrl(p.events[0])+(q?'&'+new URLSearchParams({q}):'')}>
      <span className="float-right" aria-hidden="true">↗</span>
      <h2 className="text-xl font-semibold">{display(p)}</h2>
      <p>{[p.city,metro(p)?p.name:p.address].filter(Boolean).join(' · ')}</p>
      <p className="mt-4 text-teal-deep">{tj?'Чорабиниҳо':'Событий'} · {p.events.length}</p>
      <p>{eventDate(p.events[0],lang)} · {t(p.events[0].title)}</p>
    </Link>)}
    {!visible.length&&<p>{tj?'Макон ёфт нашуд.':'Подходящих площадок пока нет.'}</p>}
   </>}
 </StaticPage>
}

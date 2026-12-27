import {useLanguage,tajikLabel} from '../lib/language.js'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {CATEGORY_LABELS,dateKey,matchesDate,searchFor} from '../lib/discovery.js'

export function recoverCover(e,slug){
  const img=e.currentTarget
  const local='/images/bakhrom-kodir-2027.webp'
  if(slug==='bakhrom-kodir-kvartirnik-2027'&&img.getAttribute('src')!==local)img.src=local
}

export default function BackupSchedule({slug,city,category,date,query='',free,loading=false,children=null}){
  const {t}=useLanguage()
  const [copy,setCopy]=useState(null)
  useEffect(()=>{
    if(copy)return
    const controller=new AbortController()
    const delay=setTimeout(async()=>{
      try{
        const res=await fetch('/public-schedule.json',{cache:'no-store',signal:controller.signal})
        if(!res.ok)return
        const data=await res.json()
        const age=Date.now()-data.created
        if(controller.signal.aborted||!Array.isArray(data.events)||!(age>=0&&age<7200000))return
        setCopy(data)
      }catch{/* Keep the normal retry control available. */}
    },loading?1500:0)
    return ()=>{clearTimeout(delay);controller.abort()}
  },[loading,copy])
  useEffect(()=>{
    if(!copy)return
    const expiry=setTimeout(()=>setCopy(null),Math.max(0,copy.created+7200000-Date.now()))
    return ()=>clearTimeout(expiry)
  },[copy])
  if(!copy||free)return children
  const match=searchFor(query)
  const rows=copy.events.filter(e=>e.day>=dateKey()&&(!slug||slug===e.slug)&&(!city||city===e.city)&&
    (!category||category===e.category)&&matchesDate(e.day,date)&&match(e.title,e.city,e.venue,e.slug,e.category,CATEGORY_LABELS[e.category],tajikLabel(e.category),tajikLabel(CATEGORY_LABELS[e.category])))
  if(!rows.length)return children
  return <section className="my-6 w-full max-w-3xl mx-auto text-left" aria-label={t('Резервная афиша')}>
    <p role="status" className="mb-3 text-sm text-muted">{t('Резервная афиша')} · {new Date(copy.created).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'})} {t('МСК. Данные могли измениться. Цены и регистрация недоступны.')}</p>
    {rows.map(e=><article key={e.slug} className="rounded-2xl overflow-hidden border border-border bg-white mb-4">
      {e.image&&<img className="w-full" src={e.image} alt=""/>}
      <div className="p-5">
        <p>{[e.day.split('-').reverse().join('.'),e.time].filter(Boolean).join(' · ')}</p>
        <h2 className="text-xl font-semibold my-2">{slug?e.title:<Link className="underline" to={'/events/'+e.slug}>{e.title}</Link>}</h2>
        <p>{[e.city,e.venue,e.address].filter(Boolean).join(' · ')}</p>
      </div>
    </article>)}
  </section>
}

import { useLanguage } from '../lib/language.js'
import {useEffect,useState} from 'react'
import JetMark from './JetMark.jsx'
import './EventCountdown.css'

function Clock({start}){
  const {t} = useLanguage()
  const [now,setNow]=useState(Date.now)
  const remaining=Math.ceil((start-now)/1000)
  const running=remaining>0
  useEffect(()=>{
    if(!running)return
    const tick=()=>setNow(Date.now())
    const id=setInterval(tick,1000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',tick)}
  },[running])
  if(!running)return null
  const values=[Math.floor(remaining/86400),Math.floor(remaining/3600)%24,Math.floor(remaining/60)%60,remaining%60]
  return <section className="jet-countdown" aria-label={t('Обратный отсчёт')}>
    <div className="jet-countdown-title"><JetMark size={24}/>{t('До начала события')}</div>
    <div className="jet-countdown-row" role="timer" aria-live="off">
      {['Дни','Часы','Минуты','Секунды'].map((unit,i)=><div key={unit}>
        <strong>{String(values[i]).padStart(2,'0')}</strong>{t(unit)}
      </div>)}
    </div>
  </section>
}

export default function EventCountdown({event}){
  if(event.status!=='active'||!['Москва','Санкт-Петербург'].includes(event.city)||!event.time)return null
  const start=Date.parse(event.rawDate+'T'+event.time+':00+03:00')
  return Number.isFinite(start)?<Clock key={start} start={start}/>:null
}

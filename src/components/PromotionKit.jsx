import {useEffect,useState} from 'react'
import {getEvent} from '../lib/api.js'
import {promotionQr} from '../lib/socialPoster.js'
import PosterDownload from './PosterDownload.jsx'

export default function PromotionKit({event,link,source,t}){
 const [details,setDetails]=useState(null)
 const [short,setShort]=useState(false)
 const [notice,setNotice]=useState('')
 const [qr,setQr]=useState('')
 useEffect(()=>{
  let alive=true
  getEvent(event.id).then(result=>{
   if(alive&&result?.status==='active'&&result.dbId===event.id)setDetails(result)
  }).catch(()=>{})
  return ()=>{alive=false}
 },[event.id])
 useEffect(()=>{
  setNotice('')
  setQr('')
 },[link])
 const date=event.event_date?.split('-').reverse().join('.')
 const when=[date,details?.time].filter(Boolean).join(' · ')
 const where=[event.city,details?.venue].filter(Boolean).join(', ')
 const message=short?[event.title,when,where,link].filter(Boolean).join(' — '):
  [t('Приглашаем на «','Шуморо ба «')+event.title+t('»!','» даъват мекунем!'),when,where,details?.ageRating,
   details?.freeRegistrationEnabled?t('Бесплатная регистрация','Бақайдгирии ройгон'):'',
   '\n'+t('Подробности на Jetūna','Маълумоти бештар дар Jetūna'),link].filter(Boolean).join('\n')
 async function copy(){
  try{await navigator.clipboard.writeText(message);setNotice(t('Текст скопирован','Матн нусхабардорӣ шуд'))}
  catch{setNotice(t('Выделите текст и скопируйте вручную.','Матнро интихоб карда, дастӣ нусхабардорӣ кунед.'))}
 }
 return <div className="mt-5 grid gap-4 min-w-0">
  <h3>{t('Материалы для продвижения','Маводи таблиғотӣ')}</h3>
  <div className="grid gap-4 md:grid-cols-2 min-w-0">
   <div className="min-w-0">
    <label className="workspace-field">{t('Формат текста','Шакли матн')}
     <select value={short?'short':'post'} onChange={e=>{setShort(e.target.value==='short');setNotice('')}}>
      <option value="post">{t('Пост','Нашр')}</option><option value="short">{t('Короткий анонс','Эълони кӯтоҳ')}</option>
     </select>
    </label>
    <textarea readOnly aria-label={t('Текст публикации','Матни нашр')} value={message} onFocus={e=>e.target.select()} rows={short?4:8} className="my-3 w-full rounded-xl border p-3 text-sm"/>
    <button className="primary-action" type="button" onClick={copy}>{t('Копировать текст','Нусхабардории матн')}</button>
    <div role="status">{notice}</div>
   </div>
   <div className="min-w-0">
    <p>{t('QR-код ведёт на афишу с меткой выбранного канала. Для листовок выберите «Печать и QR».','Рамзи QR ба саҳифаи чорабинӣ бо нишонаи канали интихобшуда мебарад. Барои варақаҳо «Печать и QR»-ро интихоб кунед.')}</p>
    {!qr?<button type="button" className="primary-action mt-3" onClick={()=>{
     try{setQr(promotionQr(link))}catch{setNotice(t('Не удалось создать QR-код','Сохтани рамзи QR муяссар нашуд'))}
    }}>{t('Создать QR-код','Сохтани рамзи QR')}</button>:<>
     <img className="mx-auto my-2 w-44 max-w-full" src={qr} alt={t('QR-код афиши','Рамзи QR барои эълон')}/>
     <a className="inline-action" href={qr} download={'jetuna-'+event.id+'-'+source+'.png'}>{t('Скачать QR-код','Боргирии рамзи QR')} · PNG 1200 × 1200</a>
    </>}
    {details&&<PosterDownload key={link} event={details} promotionLink={link}/>}
   </div>
  </div>
 </div>
}

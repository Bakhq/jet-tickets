import PromotionKit from './PromotionKit.jsx'
import {useState} from 'react'
import {channels,eventLink,breakdown} from '../lib/channels.js'
import {useLanguage} from '../lib/language.js'

export default function ChannelAnalytics({records,events,selected}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const [source,choose]=useState('telegram')
 const [notice,setNotice]=useState(null)
 if(!Array.isArray(records))return null
 const event=selected?events.find(e=>e.id===selected):null
 const link=eventLink(event?.slug||event?.id,source)
 const rows=breakdown(records,events)
 const tagged=rows.filter(r=>r.key!=="other"&&r.count>0)
 const leaders=tagged.filter(r=>r.count===tagged[0]?.count)
 async function copy(){
  try{await navigator.clipboard.writeText(link);setNotice({link,ok:true})}
  catch{setNotice({link,ok:false})}
 }
 return <div className="workspace-chart">
  <h3>{t('Источники просмотров','Манбаъҳои боздид')}</h3>
  <p className="text-sm text-muted mb-4">{t('Учитываем первый просмотр афиши за день в каждой вкладке. Без метки учитываются также старые просмотры.','Дар ҳар варақаи браузер боздиди аввалини эълон дар як рӯз ҳисоб мешавад. Боздидҳои пешина низ бе нишона ҳисоб мешаванд.')}</p>
  <p className="mb-3 font-semibold">{tagged.length?t("Больше всего просмотров по меткам · ","Бештарин боздид бо нишона · ")+leaders.map(r=>channels[r.key]).join(", ")+" · "+leaders[0].count:t("Пока нет просмотров по меткам","Ҳоло боздид бо нишона нест")}</p>
  {rows.map(({key,count,share})=><div key={key} className="mb-3">
   <div className="flex justify-between gap-2 text-sm"><span>{channels[key]||t('Без известной метки','Бе нишонаи шинохта')}</span>
    <strong>{count.toLocaleString('ru-RU')} · {share.toLocaleString('ru-RU',{maximumFractionDigits:1})}%</strong></div>
   <div className="h-2 rounded-full bg-[#ece9df] mt-1"><div className="h-full rounded-full bg-[#105950]" style={{width:share+'%'}}/></div>
  </div>)}
  <h3 className="mt-5">{t('Рекламная ссылка','Пайванди таблиғотӣ')}</h3>
  {event?.status==='active'?<>
   <label className="workspace-field">{t('Канал','Канал')}
    <select aria-label={t('Канал','Канал')} value={source} onChange={e=>{choose(e.target.value);setNotice(null)}}>
     {Object.entries(channels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select>
   </label>
   <input className="w-full min-w-0 p-3 border rounded-xl my-3" readOnly aria-label={t('Ссылка на афишу','Пайванди эълон')} value={link} onFocus={e=>e.target.select()}/>
   <button type="button" className="primary-action" onClick={copy}>{t('Копировать ссылку','Нусхабардории пайванд')}</button>
   <div role="status">{notice?.link===link&&(notice.ok?t('Ссылка скопирована','Пайванд нусхабардорӣ шуд'):t('Выделите ссылку и скопируйте вручную.','Пайвандро интихоб карда, дастӣ нусхабардорӣ кунед.'))}</div>
   <PromotionKit key={event.id} event={event} link={link} source={source} t={t}/>
  </>:<p>{t('Выберите опубликованное мероприятие в фильтре выше.','Аз рӯйхати боло чорабинии нашршударо интихоб кунед.')}</p>}
 </div>
}

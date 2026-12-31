import {useLanguage} from '../lib/language.js'
import {useState} from 'react'
import {letter,draft} from '../lib/campaignLetter.js'
export default function CampaignLetter({event,slug,row,previewOnly=false}){
 const {t}=useLanguage()

 const [open,toggle]=useState(false),[notice,report]=useState('')
 const content=letter(event,slug,row)
 function download(){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([draft(content)],{type:'message/rfc822'}))
  link.download='jetuna.eml'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 return <details className="w-full min-w-0 my-2" onToggle={e=>toggle(e.currentTarget.open)}>
  <summary className="cursor-pointer underline">{row?.label.startsWith('REF-')?t('Партнёрская ссылка и письмо'):row?.label.startsWith('GIFT-')?t('Подарочный сертификат'):t('Фирменное письмо')}</summary>
  {open&&<>
   <div className="my-3 rounded-xl p-5 space-y-3 break-words" style={{background:'#fff',color:'#073f36'}}>
    <div className="rounded-xl p-4 text-2xl" style={{background:'#073f36',color:'#a6f6dd'}}>◇ Jetūna</div>
    <p>{content.subject}</p><h3 className="text-xl font-bold">{event.title}</h3>
    <p>{event.rawDate?.split('-').reverse().join('.')}</p>
    {row&&<><p>{t("Скидка")} {row.amount}{row.kind==='rub'?' ₽':' %'}</p><strong className="break-all">{row.label}</strong><p>{t("Введите код при бронировании.")} {row.label.startsWith('GIFT-')&&'Код одноразовый. Неиспользованная часть скидки не переносится. '}Код не является билетом и не резервирует место.</p></>}
    <a className="block underline" href={content.url}>{t("Открыть афишу →")}</a>
   </div>
   {previewOnly?<p>{t("Предпросмотр. Для применения кода требуется бронирование с промокодами.")}</p>:<button className="secondary-action" onClick={download}>{t("Скачать черновик .eml")}</button>}
   {!previewOnly&&row?.label.startsWith('REF-')&&<><button className="secondary-action" onClick={async()=>{try{await navigator.clipboard.writeText(content.url);report('Ссылка скопирована')}catch{report(content.url)}}}>{t("Копировать ссылку")}</button>
    <p className="break-all" role="status">{notice}</p><p>Брони и подтверждённые заказы по этому коду видны в разделе «Условия и статистика».</p></>}
   {!previewOnly&&<p className="text-sm my-2">{t("Откройте черновик в почтовой программе и укажите получателя. Автоматической отправки нет.")}</p>}
  </>}
 </details>
}

import {useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'
import {ticketQrPng} from '../lib/ticketQr.js'
import {useLanguage} from '../lib/language.js'

async function readCode(file){
 if(!file||file.size>12*1024*1024)throw Error()
 const image=await createImageBitmap(file)
 const canvas=document.createElement('canvas')
 const scale=Math.min(1,1800/Math.max(image.width,image.height))
 canvas.width=image.width*scale
 canvas.height=image.height*scale
 const ctx=canvas.getContext('2d')
 ctx.drawImage(image,0,0,canvas.width,canvas.height)
 image.close()
 const {default:decode}=await import('jsqr')
 const result=decode(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
 if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(result?.data))throw Error()
 return result.data
}

async function makePass(event,guest,caption){
 const img=new Image()
 img.src=ticketQrPng(guest.token)
 await img.decode()
 const canvas=document.createElement('canvas')
 canvas.width=900
 canvas.height=1200
 const c=canvas.getContext('2d')
 c.fillStyle='#105950'
 c.fillRect(0,0,900,1200)
 c.textAlign='center'
 c.fillStyle='#fff'
 c.font='bold 54px sans-serif'
 c.fillText('Jetūna',450,90)
 c.font='36px sans-serif'
 c.fillText(caption,450,157,820)
 c.font='bold 44px sans-serif'
 c.fillText(event.title,450,240,820)
 c.font='34px sans-serif'
 c.fillText(event.rawDate,450,300)
 c.imageSmoothingEnabled=false
 c.drawImage(img,122,350,656,656)
 c.font='bold 46px sans-serif'
 c.fillText(guest.label,450,1110,820)
 return canvas.toDataURL()
}

export default function GuestPass({event,row,onUsed}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const [result,set]=useState(null),[busy,lock]=useState(false)
 const messages={
  early:t('Вход доступен в день события по Москве.','Вуруд дар рӯзи чорабинӣ бо вақти Маскав имконпазир аст.'),
  inactive:t('Событие недоступно или завершено.','Чорабинӣ дастнорас ё анҷом ёфтааст.'),
  invalid:t('Код не подходит для этого события.','Рамз барои ин чорабинӣ мувофиқ нест.'),
  used:t('Повторный вход запрещён.','Вуруди такрорӣ манъ аст.'),
  valid:result?.ticket?t('Билет действителен. Сверьте номер.','Чипта эътибор дорад. Рақамро санҷед.'):t('Код действителен. Сверьте имя.','Рамз эътибор дорад. Номро санҷед.'),
  accepted:t('Вход подтверждён.','Вуруд тасдиқ шуд.'),
  error:t('Нет подтверждения. Проверьте код ещё раз.','Тасдиқ нест. Рамзро такроран санҷед.'),
  unreadable:t('QR не распознан. Выберите чёткое фото до 12 МБ.','QR хонда нашуд. Акси равшан то 12 МБ интихоб кунед.')
 }
 async function run(action,key){
  if(busy)return
  lock(true);set(null)
  try{
   if(action==='inspect'){
    try{key=await readCode(key)}catch{set({state:'unreadable'});return}
   }
   const {data,error}=await supabase.rpc('guest_pass',{event_arg:event.eventId,action_arg:action,key_arg:key})
   if(error||!data)throw Error()
   if(data.state==='issued')data.png=await makePass(event,data,t('Именное приглашение','Даъватномаи шахсӣ'))
   if(['used','accepted'].includes(data.state))onUsed?.()
   set({...data,key})
  }catch{set({state:'error'})}
  finally{lock(false)}
 }
 return <div className="min-w-0 my-2">
  {row?<button className="secondary-action" disabled={busy} onClick={()=>run('issue',row.id)}>
    {t('Получить QR','Гирифтани QR')}</button>:
   <label className="block p-3 border rounded-xl">{t('Проверить QR билета или приглашения по фото','Санҷиши QR-и чипта ё даъватнома аз рӯи акс')}
    <input className="block w-full mt-2" type="file" accept="image/*" disabled={busy}
     onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)run('inspect',file)}}/>
   </label>}
  {busy&&<p role="status">{t('Проверяем…','Санҷида истодаем…')}</p>}
  {result&&<div role="status" className="mt-2 break-words">
   {result.png?<><img src={result.png} alt={result.label} width="230"/>
    <a className="inline-action" href={result.png} download="Jetuna-invite.png">{t('Скачать приглашение','Боргирии даъватнома')}</a></>:
    <strong>{messages[result.state]} {result.label}</strong>}
   {result.state==='valid'&&<button disabled={busy} className="primary-action" onClick={()=>run('admit',result.key)}>{t('Подтвердить вход','Тасдиқи вуруд')}</button>}
   <button className="secondary-action ml-2" onClick={()=>set(null)}>{t('Закрыть','Пӯшидан')}</button>
  </div>}
 </div>
}

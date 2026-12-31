import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

export default function TelegramLink({lang}){
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const [state,set]=useState('loading')
 const [busy,lock]=useState(false)
 const [token,save]=useState('')
 const [code,type]=useState('')
 useEffect(()=>{
  let live=true
  supabase.rpc('jetuna_telegram',{op:'status'}).then(({data,error})=>{
   if(live)set(error?'error':data?.status||'error')
  },()=>{if(live)set('error')})
  return ()=>{live=false}
 },[])
 async function act(op){
  if(busy)return
  lock(true)
  try{
   const {data,error}=await supabase.rpc('jetuna_telegram',{op,val:op==='finish'?code.trim():''})
   if(error||!data)throw Error()
   save(data.token||'');type('')
   set(op==='finish'&&data.status==='off'?'expired':data.status)
  }catch{set('error')}finally{lock(false)}
 }
 const pending=['pending','invalid'].includes(state)
 const btn='inline-block px-4 py-3 rounded-xl font-semibold bg-teal text-ink disabled:opacity-60'
 return <section className="bg-white rounded-2xl p-5 mb-5 border border-border">
  <h2 className="font-bold text-xl">Telegram · @JetonaBot</h2>
  <p className="my-3 text-sm">{t('Бот сможет показывать и добавлять события в избранное. Для этого мы свяжем личный чат с аккаунтом. Отключение сохранит избранное и напоминания.','Бот рӯйдодҳоро дар интихобшудаҳо нишон медиҳад ва илова мекунад. Чат ба ҳисоб пайваст мешавад. Ҳангоми қатъ интихобшудаҳо ва ёдраскуниҳо мемонанд.')}</p>
  <div role="status" className="mb-3">{({loading:'…',linked:t('Подключено','Пайваст шуд'),invalid:t('Неверный код. Проверьте сообщение бота.','Рамз нодуруст аст.'),expired:t('Запрос недействителен. Создайте новый.','Дархости нав созед.'),error:t('Не удалось проверить связь.','Пайваст санҷида нашуд.')})[state]}</div>
  {state==='linked'?<button className="underline" disabled={busy} onClick={()=>act('unlink')}>{t('Отключить Telegram','Қатъи пайваст')}</button>:state==='error'?<button disabled={busy} onClick={()=>act('status')}>{t('Повторить','Такрор')}</button>:state!=='loading'&&<>
   {pending&&<form onSubmit={e=>{e.preventDefault();act('finish')}} className="mb-4">
    {token&&<a className="inline-block underline font-semibold" target="_blank" rel="noopener noreferrer" href={'https://t.me/JetonaBot?start=link_'+(lang==='tg'?'tj':'ru')+'_'+token}>{t('Открыть Telegram ↗','Кушодани Telegram ↗')}</a>}
    <p className="my-3">{t('Нажмите «Запустить» в боте. Вернитесь сюда и введите код за 10 минут. Никому не передавайте ссылку и код.','Ботро оғоз кунед ва дар давоми 10 дақиқа рамзро ин ҷо ворид кунед. Рамз ва пайвандро ба касе нафиристед.')}</p>
    <label className="block">{t('Код из Telegram','Рамзи Telegram')}<input className="block w-full border rounded-xl p-3 my-2" autoComplete="off" maxLength={8} required pattern="[a-fA-F0-9]{8}" value={code} onChange={e=>type(e.target.value)}/></label>
    <button className={btn} disabled={busy}>{t('Подтвердить','Тасдиқ')}</button>
    <button type="button" className="ml-3 underline" disabled={busy} onClick={()=>act('unlink')}>{t('Отмена','Бекор')}</button>
   </form>}
   <button className={pending?'underline':btn} disabled={busy} onClick={()=>act('begin')}>{pending?t('Новая ссылка','Пайванди нав'):t('Подключить Telegram','Пайваст кардани Telegram')}</button>
  </>}
 </section>
}

import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'

const banks={sber:'Сбербанк',tbank:'Т-Банк'}
function Review({row,run,busy}){
 const [ref,set]=useState('')
 const [verified,check]=useState(false)
 return <article className="p-4 border border-border rounded-xl space-y-3">
 <strong>{row.code} · 2 000 ₽ · {banks[row.bank]}</strong>
 <p>{new Date(row.sent).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</p>
 <p>Проверьте поступление в выписке. Сопоставьте код заказа в сообщении. При сомнении уточните данные у покупателя до выдачи.</p>
 <label>Идентификатор операции из выписки (6–80 латинских букв, цифр или дефисов, без данных карты)<input className="w-full border rounded-xl p-3 bg-transparent" value={ref} maxLength={80} onChange={e=>{set(e.target.value.trim());check(false)}}/></label>
 <label className="block"><input type="checkbox" checked={verified} onChange={e=>check(e.target.checked)}/> Зачисление 2 000 ₽ по этому заказу проверено</label>
 <button className="primary-action disabled:opacity-40" disabled={busy||!verified||!/^[a-zA-Z0-9-]{6,80}$/.test(ref)} onClick={()=>run('accept',row.id,ref)}>Выдать билет</button>
 <button className="underline ml-2" disabled={busy||verified} onClick={()=>{if(window.confirm('Перевод не поступил? Снять резерв '+row.code+' без выдачи билета?'))run('decline',row.id)}}>Отклонить</button>
 </article>
}
function Clock({until}){
 const [now,set]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>set(Date.now()),1000);return ()=>clearInterval(id)},[])
 const s=Math.max(0,Math.floor((until-now)/1000))
 return <strong>{s?'Резерв '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'Время вышло. Не переводите деньги. Обновите статус.'}</strong>
}
export default function Transfer({admin=false}){
 const [data,set]=useState(null),[busy,lock]=useState(false),[error,fail]=useState(''),[agreed,agree]=useState(false)
 const pending=useRef(false)
 async function run(op=admin?'queue':'read',request_id=null,value=null){
   if(pending.current)return
   pending.current=true;lock(true);fail('')
   try{
     const {data:r,error:e}=await supabase.rpc('concert_transfer_step',{op,request_id,value})
     if(e||!r)throw e
     set({...r,until:Date.now()+Date.parse(r.deadline)-Date.parse(r.now)})
     agree(false)
   }catch(e){
     set(null)
     fail(e?.code==='23505'?'Заказ или банковская операция уже зарегистрированы. Обновите статус.':e?.message==='limit'?'Слишком много попыток. Попробуйте позже.':'Не удалось подтвердить действие. Обновите статус. Если деньги отправлены, не платите повторно и обратитесь в поддержку.')
   }finally{lock(false);pending.current=false}
 }
 useEffect(()=>{run()},[])
 useEffect(()=>{
   if(!data||admin||!['sent','held'].includes(data.stage))return
   const id=setInterval(()=>{if(!document.hidden)run()},15000)
   const expiry=data.stage==='held'?setTimeout(()=>run(),Math.max(100,data.until-Date.now()+100)):null
   function resume(){if(!document.hidden)run()}
   document.addEventListener('visibilitychange',resume)
   return ()=>{clearInterval(id);clearTimeout(expiry);document.removeEventListener('visibilitychange',resume)}
 },[data,admin])
 const controls=<><button className="underline" disabled={busy} onClick={()=>run()}>{busy?'Проверяем…':'Обновить статус'}</button>{error&&<p role="alert">{error} <Link className="underline" to="/contacts">Контакты</Link></p>}</>
 if(admin)return <section className="p-5 border border-border rounded-2xl my-4 space-y-4">
 <h2 className="text-xl font-bold">Переводы · Квартирник</h2>{controls}
 {data&&<><p>{data.enabled?'Приём заказов открыт':'Новые заказы отключены'} · На проверке {data.rows.length}</p>
 <button className="secondary-action" disabled={busy} onClick={()=>{if(window.confirm('Изменить приём новых заказов?'))run(data.enabled?'disable':'enable')}}>{data.enabled?'Приостановить':'Возобновить'}</button>
 {data.rows.map(row=><Review key={row.id} row={row} busy={busy} run={run}/>)}</>}
 </section>
 const held=data?.stage==='held', sent=data?.stage==='sent'
 return <main className="jet-discovery min-h-screen"><div className="max-w-xl mx-auto px-5 py-10 space-y-5">
 <Link className="underline" to="/events/bakhrom-kodir-kvartirnik-2027">← К мероприятию</Link>
 <section className="rounded-2xl p-6 space-y-3" style={{background:'#063f36',color:'white'}}>
 <p>Jetūna · Москва · 12+</p><h1 className="text-2xl font-bold">Бахром Кодир — «Квартирник»</h1>
 <p>2 мая 2027 · 18:00 МСК · Большой Овчинниковский переулок, 24с4</p>
 <strong>1 билет · Свободная рассадка · 2 000 ₽</strong></section>
 {controls}
 {data&&<section aria-live="polite" className="space-y-4">
 {data.code&&<p>Заказ <strong>{data.code}</strong></p>}
 {held&&<>
 <Clock until={data.until}/>
 {data.phone&&data.until>Date.now()&&<><p>В приложении банка выберите перевод по СБП по номеру телефона. Получатель — организатор. Укажите код заказа в сообщении.</p>
 <div className="rounded-xl border p-4"><strong>{banks[data.bank]} · 2 000 ₽</strong><p className="text-2xl font-bold select-all">+{data.phone}</p><p>Сообщение: {data.code}</p></div>
 <p>Проверьте получателя и комиссию банка. Если нельзя указать код, свяжитесь с организатором до перевода. Не платите повторно.</p></>}
 <button disabled={busy} className="primary-action" onClick={()=>run('sent',data.id)}>Я перевёл 2 000 ₽</button>
 <button className="underline ml-3" disabled={busy} onClick={()=>{if(window.confirm('Деньги не отправлены? Снять резерв?'))run('cancel',data.id)}}>Отменить резерв</button></>}
 {sent&&<p>Организатор проверяет поступление в {banks[data.bank]}. Ваше место сохранено. Не переводите повторно. После подтверждения билет появится в личном кабинете.</p>}
 {data.stage==='paid'&&<p>Билет оформлен. <Link className="underline" to="/account?section=tickets">Открыть QR-билет →</Link></p>}
 {['declined','expired','cancelled'].includes(data.stage)&&<p>Резерв закрыт. Если вы уже перевели деньги, сообщите код заказа в поддержку. Не переводите повторно.</p>}
 {!held&&!sent&&(data.open?<><p>Перевод по номеру телефона напрямую организатору. Банк не отправляет подтверждение сайту. Билет выдаётся после ручной сверки. Один заказ — один билет.</p>
 <label className="block"><input type="checkbox" checked={agreed} onChange={e=>agree(e.target.checked)}/> Принимаю <Link className="underline" to="/terms">условия заказа</Link> и ознакомлен с <Link className="underline" to="/refund">возвратом</Link>.</label>
 <p>Выберите банк получателя для резерва на 15 минут</p>
 {Object.entries(banks).map(([v,name])=><button key={v} disabled={busy||!agreed} className="primary-action disabled:opacity-40 mr-2" onClick={()=>run('reserve',null,v)}>{name}</button>)}</>:<p>Новые заказы сейчас недоступны.</p>)}
 </section>}
 <Link className="inline-block underline" to="/contacts">Связаться с организатором</Link>
 </div></main>
}

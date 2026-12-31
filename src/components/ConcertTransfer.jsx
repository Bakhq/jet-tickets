import {useEffect,useRef,useState} from 'react'
import qrcode from '../vendor/qrcode.mjs'
import {Link,useLocation} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'

const banks={sber:'Сбербанк',tbank:'Т-Банк'}
const amount=n=>((n||1)*2000).toLocaleString('ru-RU')+' ₽'
function Review({row,run,busy}){
 const [ref,set]=useState('')
 const [verified,check]=useState(false)
 return <article className="p-4 border border-border rounded-xl space-y-3">
 <strong>{row.code} · Билетов — {row.quantity} · {amount(row.quantity)} · {banks[row.bank]}</strong>
 <p>{new Date(row.sent).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</p>
 <p>Проверьте поступление в выписке. Сопоставьте код заказа в сообщении. При сомнении уточните данные у покупателя до выдачи.</p>
 <label>Идентификатор операции из выписки (6–80 латинских букв, цифр или дефисов, без данных карты)<input className="w-full border rounded-xl p-3 bg-transparent" value={ref} maxLength={80} onChange={e=>{set(e.target.value.trim());check(false)}}/></label>
 <label className="block"><input type="checkbox" checked={verified} onChange={e=>check(e.target.checked)}/> Зачисление {amount(row.quantity)} по этому заказу проверено</label>
 <button className="primary-action disabled:opacity-40" disabled={busy||!verified||!/^[a-zA-Z0-9-]{6,80}$/.test(ref)} onClick={()=>run(row.quantity>1?'accept_group':'accept',row.id,ref)}>Выдать билеты</button>
 <button className="underline ml-2" disabled={busy||verified} onClick={()=>{if(window.confirm('Перевод не поступил? Снять резерв '+row.code+' без выдачи билета?'))run('decline',row.id)}}>Отклонить</button>
 </article>
}
function Clock({until}){
 const [now,set]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>set(Date.now()),1000);return ()=>clearInterval(id)},[])
 const s=Math.max(0,Math.floor((until-now)/1000))
 return <strong>{s?'Резерв '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'Время вышло. Не переводите деньги. Обновите статус.'}</strong>
}
function TrialTicket({code,quantity}){
 const [image,show]=useState('')
 function simulate(){
   show(Array.from({length:quantity||1},(_,i)=>{
   const qr=qrcode(0,'M')
   qr.addData('JETUNA:TEST:NOT-VALID:'+code+':'+i,'Byte')
   qr.make()
   return qr.createDataURL(6,24)
   }))
 }
 return <section className="p-5 rounded-2xl space-y-3" style={{background:'#063f36',color:'white'}}>
   <strong>ТЕСТ · Без списания денег</strong>
   <p>Заказ {code} · Сумма для проверки {amount(quantity)}</p>
   {image?<div role="status">
     <h2 className="text-xl font-bold">Тест пройден · QR сформирован</h2>
     {image.map((src,i)=><img key={i} className="my-3" src={src} alt={'Тестовый QR '+(i+1)+', недействителен для входа'}/>)}
     <p>Тестовый билет не даёт права на вход. Реальный заказ не изменён.</p>
     <button type="button" className="underline mt-3" onClick={()=>show('')}>Повторить тест</button>
   </div>:<>
     <p>Банк не откроется. Тестовый QR появится сразу без участия организатора.</p>
     <button type="button" onClick={simulate} style={{background:'#91f7df',color:'#063f36',fontWeight:700,borderRadius:12,padding:'14px 18px'}}>Оплатить · тест 0 ₽</button>
   </>}
   <div><Link className="underline" to="/account/concert-ticket">Вернуться к реальному заказу</Link></div>
 </section>
}

export default function Transfer({admin=false}){
 const trial=new URLSearchParams(useLocation().search).get('test')==='1'
 const [data,set]=useState(null),[busy,lock]=useState(false),[error,fail]=useState(''),[agreed,agree]=useState(false)
 const [bank,pick]=useState(''),[hint,warn]=useState(''),[copied,mark]=useState('')
 const [count,setCount]=useState(1)
 const panel=useRef(null)
 const pending=useRef(false)
 async function copy(value){
   try{await navigator.clipboard.writeText(value);mark('Скопировано')}
   catch{mark('Выделите номер или код долгим нажатием и скопируйте вручную.')}
 }
 useEffect(()=>{
   if(!admin&&data?.stage==='held'){
     panel.current?.scrollIntoView({block:'center'})
   }
 },[admin,data?.id,data?.stage])
 async function run(op=admin?'queue':'read',request_id=null,value=null){
   if(pending.current)return
   pending.current=true;lock(true);fail('')
   try{
     const {data:r,error:e}=await supabase.rpc('concert_transfer_step',{op,request_id,value})
     if(e||!r)throw e
     if(admin&&(!Array.isArray(r.rows)||typeof r.enabled!=='boolean'))throw Error('queue')
     if(!admin&&typeof r.open!=='boolean')throw Error('status')
     set({...r,until:Date.now()+Date.parse(r.deadline)-Date.parse(r.now)})
     agree(false);pick('');warn('');mark('')
   }catch(e){
     set(null)
     fail(e?.code==='23505'?'Заказ или банковская операция уже зарегистрированы. Обновите статус.':e?.message==='limit'?'Слишком много попыток. Попробуйте позже.':'Не удалось подтвердить действие. Обновите статус. Если деньги отправлены, не платите повторно и обратитесь в поддержку.')
   }finally{lock(false);pending.current=false}
 }
 useEffect(()=>{run()},[])
 useEffect(()=>{
   if(trial||!data||admin||!['sent','held'].includes(data.stage))return
   const id=setInterval(()=>{if(!document.hidden)run()},15000)
   const expiry=data.stage==='held'?setTimeout(()=>run(),Math.max(100,data.until-Date.now()+100)):null
   function resume(){if(!document.hidden)run()}
   document.addEventListener('visibilitychange',resume)
   return ()=>{clearInterval(id);clearTimeout(expiry);document.removeEventListener('visibilitychange',resume)}
 },[data,admin,trial])
 const controls=<><button className="underline" disabled={busy} onClick={()=>run()}>{busy?'Проверяем…':'Обновить статус'}</button>{error&&<p role="alert">{error} <Link className="underline" to="/contacts">Контакты</Link></p>}</>
 if(admin)return <section className="p-5 border border-border rounded-2xl my-4 space-y-4">
 <h2 className="text-xl font-bold">Переводы · Квартирник</h2>{controls}
 {data&&<><p>{data.enabled?'Приём заказов открыт':'Новые заказы отключены'} · На проверке {data.rows.length}</p>
 <button className="secondary-action" disabled={busy} onClick={()=>{if(window.confirm('Изменить приём новых заказов?'))run(data.enabled?'disable':'enable')}}>{data.enabled?'Приостановить':'Возобновить'}</button>
 {data.rows.map(row=><Review key={row.id} row={row} busy={busy} run={run}/>)}</>}
 </section>
 const held=data?.stage==='held', sent=data?.stage==='sent'
 const limit=Math.min(10,data?.remaining??1)
 const qty=held||sent?data.quantity:Math.min(count,limit||1)
 return <main className="jet-discovery min-h-screen"><div className="max-w-xl mx-auto px-5 py-10 space-y-5">
 <Link className="underline" to="/events/bakhrom-kodir-kvartirnik-2027">← К мероприятию</Link>
 <section className="rounded-2xl p-6 space-y-3" style={{background:'#063f36',color:'white'}}>
 <p>Jetūna · Москва · 12+</p><h1 className="text-2xl font-bold">Бахром Кодир — «Квартирник»</h1>
 <p>2 мая 2027 · 18:00 МСК · Большой Овчинниковский переулок, 24с4</p>
 <strong>Свободная рассадка · 2 000 ₽ за билет</strong></section>
 {controls}
 {trial&&data&&(sent?<TrialTicket key={data.id} code={data.code} quantity={data.quantity}/>:<p>Для теста войдите в аккаунт, из которого отправлена заявка на проверку перевода. <Link className="underline" to="/account/concert-ticket">Проверить реальный заказ</Link></p>)}
 {!trial&&data&&<section aria-live="polite" className="space-y-4">
 {data.code&&<p>Заказ <strong>{data.code}</strong></p>}
 {held&&<>
 <div ref={panel}><h2 className="font-bold text-xl">{data.phone?"Резерв оформлен · перевод вручную":"Продажи приостановлены. Не переводите деньги."}</h2>{data.phone?<Clock until={data.until}/>:<p>Если уже отправили деньги, сообщите о переводе ниже или свяжитесь с организатором.</p>}</div>
 {data.phone&&data.until>Date.now()&&<><p>Откройте приложение банка, с которого отправляете деньги. Выберите перевод по СБП по номеру телефона. Банк получателя — {banks[data.bank]}. Укажите код заказа в сообщении.</p>
 <div className="rounded-xl border p-4"><strong>{banks[data.bank]} · {qty} × 2 000 ₽ = {amount(qty)}</strong><p className="text-2xl font-bold select-all">+{data.phone}</p><button type="button" className="underline" onClick={()=>copy('+'+data.phone)}>Скопировать номер</button><p className="mt-4 select-all">Сообщение: {data.code}</p><button type="button" className="underline" onClick={()=>copy(data.code)}>Скопировать код</button><p role="status">{copied}</p></div>
 <p>Проверьте получателя и комиссию банка. Если нельзя указать код, свяжитесь с организатором до перевода. Не платите повторно.</p></>}
 <button disabled={busy} className="primary-action" onClick={()=>{if(window.confirm('Вы уже отправили '+amount(qty)+' в приложении банка? Эта кнопка только уведомит организатора. Деньги с сайта не списываются.'))run('sent',data.id)}}>Я уже перевёл {amount(qty)}</button>
 <button className="underline ml-3" disabled={busy} onClick={()=>{if(window.confirm('Деньги не отправлены? Снять резерв?'))run('cancel',data.id)}}>Отменить резерв</button></>}
 {sent&&<p>Вы отметили перевод в {banks[data.bank]} как отправленный. Сайт не списывал деньги. Организатор проверяет поступление. Если отметили по ошибке, сообщите код заказа организатору. В резерве билетов — {qty}, сумма — {amount(qty)}. Не переводите повторно. После подтверждения билеты появятся в личном кабинете.</p>}
 {data.stage==='paid'&&<p>Оформлено билетов — {data.quantity} на {amount(data.quantity)}. <Link className="underline" to="/account?section=tickets">Открыть билеты →</Link></p>}
 {['declined','expired','cancelled'].includes(data.stage)&&<p>Резерв закрыт. Если вы уже перевели деньги, сообщите код заказа в поддержку. Не переводите повторно.</p>}
 {!held&&!sent&&(data.open?<><p>Перевод по номеру телефона напрямую организатору. Банк не отправляет подтверждение сайту. После ручной сверки одного перевода вы получите отдельный QR-код на каждый билет.</p>
 <label className="block font-semibold">Количество билетов
 <select className="ml-3 border rounded-xl p-3 bg-cream text-ink-2" value={qty} disabled={busy} onChange={e=>{setCount(Number(e.target.value));agree(false)}}>
 {Array.from({length:limit},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
 <p className="text-xl font-bold">Итого за {qty} шт. — {amount(qty)}</p>
 <h2 className="font-bold">1. Выберите банк получателя</h2>
 <p>Приложение банка автоматически не откроется. Реквизиты появятся после резервирования.</p>
 <div className="flex flex-wrap gap-3">{Object.entries(banks).map(([v,name])=><button type="button" key={v} disabled={busy} aria-pressed={bank===v} style={{padding:'12px 20px',border:'1px solid #108673',borderRadius:12,...(bank===v?{background:'#06483e',color:'white'}:{})}} onClick={()=>{pick(v);warn('')}}>{bank===v?'✓ ':''}{name}</button>)}</div>
 {bank&&<p role="status">Банк получателя — {banks[bank]}. Теперь подтвердите условия и получите реквизиты.</p>}
 <label className="block"><input type="checkbox" checked={agreed} onChange={e=>{agree(e.target.checked);warn('')}}/> Принимаю <Link target="_blank" rel="noopener" className="underline" to="/terms">условия заказа</Link> и ознакомлен с <Link target="_blank" rel="noopener" className="underline" to="/refund">возвратом</Link>.</label>
 <button type="button" disabled={busy} className="primary-action" onClick={()=>{
   if(!bank)return warn('Выберите Сбербанк или Т-Банк.')
   if(!agreed)return warn('Поставьте галочку рядом с условиями заказа, чтобы продолжить.')
   run('reserve',null,bank+':'+qty)
 }}>2. Получить реквизиты</button>
 {hint&&<p role="alert" className="font-bold">{hint}</p>}
 <p>Резерв действует 15 минут. Выполните один перевод до окончания резерва.</p>
 </>:<p>Продажи временно закрыты. Новые заказы не принимаются.</p>)}
 </section>}
 <Link className="inline-block underline" to="/contacts">Связаться с организатором</Link>
 </div></main>
}

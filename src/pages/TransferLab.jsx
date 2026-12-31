import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'
import qrcode from '../vendor/qrcode.mjs'

const methods={sbp:'СБП · +7 000 000-00-00',card:'Карта · TEST 0000',bank:'Счёт · TEST-BANK',qr:'QR · имитация перевода'}
const stages={hold:'Резерв',sent:'На проверке',paid:'Подтверждено',cancel:'Отменено',expired:'Время вышло',refund:'Возвращено'}
const status={review:'На проверке',approved:'Одобрено',rejected:'Отклонено'}
const card='rounded-2xl border border-border p-5 mb-4 space-y-3'
const field='w-full rounded-xl border border-border p-3 bg-transparent'
const fmt=t=>new Date(t).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})
function TestQR({value}){
 const qr=qrcode(0,'M')
 qr.addData('JETUNA-TEST-ONLY:'+value.replace(/-/g,''),'Byte')
 qr.make()
 return <figure><img width="180" height="180" src={qr.createDataURL(5,20)} alt="Тестовый QR"/><figcaption>ТЕСТ · не для оплаты и входа</figcaption></figure>
}
function Timer({until,refresh}){
 const [left,set]=useState(0)
 useEffect(()=>{
   function tick(){const n=Math.max(0,Math.ceil((until-Date.now())/1000));set(n);if(!n){clearInterval(id);refresh()}}
   const id=setInterval(tick,1000);tick();return ()=>clearInterval(id)
 },[until])
 return <strong>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>
}
export default function TransferLab(){
 const [data,set]=useState(null),[error,fail]=useState(''),[busy,lock]=useState(false)
 const [method,choose]=useState('sbp'),[code,enter]=useState('')
 const pending=useRef(false)
 async function run(action='read',item=null,choice=null){
   if(pending.current)return
   pending.current=true;lock(true);fail('')
   try{
     const {data:r,error:e}=await supabase.rpc('jet_sim',{action,item,choice})
     if(e||!r)throw e
     set({...r,offset:Date.now()-Date.parse(r.now)})
   }catch(e){
     set(null)
     fail(({pending:'Уже есть незавершённый резерв.',full:'Тестовые места закончились.',limit:'Достигнут лимит тестов за неделю.'})[e?.message]||'Действие не подтверждено. Проверьте код, права и состояние заказа. Обновите список.')
   }finally{pending.current=false;lock(false)}
 }
 useEffect(()=>{run()},[])
 useEffect(()=>{
   if(!data?.orders.some(o=>['hold','sent','paid'].includes(o.stage)))return
   const id=setInterval(()=>{if(!document.hidden)run()},20000)
   return ()=>clearInterval(id)
 },[data])
 function btn(label,a,id=null,v=null){
   return <button type="button" className="secondary-action mr-2 mb-2 disabled:opacity-50" disabled={busy} onClick={()=>run(a,id,v)}>{label}</button>
 }
 const own=data?.shops.find(s=>s.mine)
 return <main className="jet-discovery min-h-screen"><div className="max-w-2xl mx-auto px-4 py-8">
 <Link to="/account" className="underline">← Личный кабинет</Link>
 <section className="rounded-2xl p-6 my-5 text-white" style={{background:'#063f36'}}>
 <strong style={{color:'#91f7df'}}>JETŪNA / ТЕСТ</strong>
 <h1 className="text-3xl font-bold my-2">Прямой перевод</h1>
 <p>Квартирник · 1 билет · 2 000 ₽ · 40 условных мест</p>
 <p>Не переводите деньги. Все реквизиты вымышлены. Заказы не занимают места на мероприятии. История тестовых заказов очищается через 7 дней при следующем обращении.</p>
 </section>
 {btn(busy?'Обновляем…':'Обновить','read')}
 {error&&<p role="alert">{error}</p>}
 {data?.org&&<section className={card}>
 <h2 className="text-xl font-bold">Организатор</h2>
 {own&&<><p>{methods[own.method]} · {status[own.state]} · {own.enabled?'Включено':'Выключено'}</p>
 {own.state==='approved'&&btn(own.enabled?'Выключить':'Включить тест',own.enabled?'disable':'enable',own.code)}
 {own.enabled&&<label>Код для участника теста<input className={field} readOnly onFocus={e=>e.target.select()} value={own.code}/></label>}</>}
 <label>Тестовые реквизиты<select className={field} value={method} onChange={e=>choose(e.target.value)}>{Object.entries(methods).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
 <p>Повторная подача отключает новые резервы до проверки и меняет код.</p>
 {btn('На проверку администратору','submit',null,method)}
 </section>}
 {data?.admin&&<section className={card}><h2 className="font-bold text-xl">Проверка · администратор</h2>
 {data.shops.filter(s=>!s.mine).map(s=><div key={s.code}><p>{s.name||"Организатор"} · заявка {s.code.slice(0,8)} · {methods[s.method]} · {s.organizer?'Роль организатора':'Роль отсутствует'} · {status[s.state]}</p>
 {s.organizer&&s.state==='review'&&btn('Одобрить тест','approve',s.code)}
 {s.state!=='rejected'&&btn('Отклонить','reject',s.code)}</div>)}</section>}
 {data&&<section className={card}><h2 className="font-bold text-xl">Покупатель</h2>
 <label>Код от организатора<input className={field} value={code} onChange={e=>enter(e.target.value.trim())} placeholder="Код тестового магазина"/></label>
 {btn('Резерв на 15 минут','reserve',code||own?.enabled&&own.code||null)}
 {own?.enabled&&<p>Пустое поле — проверка своего магазина.</p>}</section>}
 <h2 className="text-xl font-bold mb-3">Заказы и возвраты · МСК</h2>
 {data?.orders.length===0&&<p>Тестовых заказов пока нет.</p>}
 {data?.orders.map(o=><article key={o.id} className={card}>
 <strong>№ {o.id.slice(0,8)} · 2 000 ₽ · {stages[o.stage]}</strong>
 <p>{fmt(o.created)} · {o.seller?'Организатор':'Покупатель'}</p>
 <p>{methods[o.method]} · TEST-{o.id.slice(0,8)}</p>
 {o.stage==='hold'&&<><Timer until={Date.parse(o.deadline)+data.offset} refresh={()=>run()}/>
 {o.buyer&&<div>{o.method==='qr'&&<TestQR value={'PAY'+o.id}/>}{btn('Я оплатил · тест','sent',o.id)}{btn('Отменить','cancel',o.id)}</div>}</>}
 {o.stage==='sent'&&<><p>Ожидается ручная сверка. Резерв сохраняется до решения организатора.</p>
 {o.seller&&<>{btn('Подтвердить поступление','confirm',o.id)}{btn('Отклонить','decline',o.id)}</>}</>}
 {o.stage==='paid'&&o.buyer&&<TestQR value={'TICKET'+o.id}/>}
 {o.stage==='paid'&&o.seller&&btn('Вернуть 2 000 ₽ · тест','refund',o.id)}
 <p>Изменено {fmt(o.changed)}</p></article>)}
 </div></main>
}

import {createRoot} from 'react-dom/client'
import {useState} from 'react'
import PaymentHub from '../../src/components/PaymentHub.jsx'

const events=[{id:'kv',title:'Бахром Кодир · Квартирник',event_date:'02.05.2027'},{id:'demo',title:'Другая площадка · Пример',event_date:'03.05.2027'}]
let seq=0
const stores=new Map()
function newStore(){return {config:{provider:'off',version:null},history:[]}}
function log(d,kind,ref='settings',qty=0,tickets=[],rub=qty*2000){
 d.history.unshift({kind,ref,qty,tickets,rub,provider:d.config.provider,version:d.config.version,seq:++seq,recorded_at:new Date().toISOString()})
}
function sample(d){
 const items=[1,2,3].map(id=>({id:'demo-'+id,state:'valid'}))
 log(d,'paid','101',3,items)
 log(d,'partial','101',3,[{...items[0],state:'cancelled'},...items.slice(1)])
 d.config.checked_at=new Date().toISOString()
}
async function request(ev,cmd,args){
 const d=stores.get(ev)||newStore()
 if(cmd==='save'){
  d.config={...args,version:crypto.randomUUID()}
  log(d,'configured')
  if(args.provider==='nethouse')sample(d)
 }else if(cmd!=='view'){
  const seen=new Set()
  const rows=d.history.filter(r=>{
    if(r.version!==d.config.version||seen.has(r.ref))return false
    seen.add(r.ref);return true
  })
  const expired=r=>Date.now()-Date.parse(r.recorded_at)>=600000
  const occupied=rows.filter(r=>r.kind==='paid'||(r.kind==='pending'&&!expired(r))).reduce((n,r)=>n+r.qty,0)
  const r=rows.find(x=>x.ref===args.ref)
  if(cmd==='reserve'){
   if(args.qty+occupied>40)throw Error()
   log(d,'pending',crypto.randomUUID(),args.qty)
  }else if(cmd==='note_refund')log(d,'refund_note','refund-'+args.ref,0,[args.seq],args.rub)
  else if(cmd==='refund')log(d,'refunded',r.ref,r.qty,r.tickets.map(t=>({...t,state:'cancelled'})))
  else if(expired(r)||cmd==='fail')log(d,expired(r)?'expired':'failed',r.ref,r.qty)
  else if(cmd==='pay')log(d,'paid',r.ref,r.qty,Array.from({length:r.qty},()=>({id:'TEST-'+crypto.randomUUID(),state:'valid'})))
 }
 stores.set(ev,d)
 return structuredClone(d)
}
function App(){
 const [admin,role]=useState(true)
 return <main><header><strong>◈ Jetūna</strong><button onClick={()=>role(!admin)}>{admin?'Вид организатора':'Вернуться в админку'}</button></header>
 <h1>{admin?'Управление оплатой':'Заказы организатора'}</h1>
 <p>Автономная демонстрация. Изменения хранятся до перезагрузки. В режиме Nethouse показан пример из трёх билетов с отменой одного. Реальные ссылки и данные не нужны.</p>
 <PaymentHub key={String(admin)} events={events} admin={admin} request={request} preview/>
 </main>
}
const d=newStore()
d.config={provider:'sandbox',version:'demo'}
stores.set('kv',d)
createRoot(document.getElementById('root')).render(<App/>)

export const event={slug:'bakhrom-kodir-kvartirnik-2027',capacity:40,price:2000}
export function fresh(){return {wallet:false,plan:null,orders:[],notifications:[]}}
export function left(db){
 return event.capacity-db.orders.reduce((n,o)=>n+(['held','paid'].includes(o.status)?o.qty:0),0)
}
export function expire(db,now){
 for(const o of db.orders) if(o.status==='held'&&o.until<=now)o.status='expired'
}
export function apply(db,action,now=Date.now(),uuid=()=>crypto.randomUUID()){
 expire(db,now)
 const {type,id,qty}=action
 const order=db.orders.find(o=>o.id===id)
 const check=(ok,message)=>{if(!ok)throw Error(message)}
 if(type==='setup'){
  check(['Start','Light'].includes(action.plan),'Выберите тариф')
  db.wallet=true
  db.plan=action.plan
 }else if(type==='hold'){
  check(db.wallet&&db.plan,'Сначала подключите тестовый кошелёк')
  check(Number.isInteger(qty)&&qty>=1&&qty<=event.capacity,'Проверьте количество')
  check(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id),'Неверный номер')
  if(order){check(order.qty===qty,'Другой состав заказа');return}
  check(qty<=left(db),'Недостаточно мест')
  db.orders.push({id,qty,total:qty*event.price,status:'held',until:now+600000,tickets:[]})
 }else{
  check(order,'Нет заказа')
  if(type==='pay'){
   if(order.status==='paid')return
   check(order.status==='held','Резерв уже снят')
   // Local simulator only. Never accept a buyer action as proof of a real transfer.
   receipt(db,{id,amount:order.total,currency:'RUB',wallet:'TEST',operation:uuid()},now,uuid)
  }else if(type==='refund'||type==='cancel'||type==='fail'){
   const refund=type==='refund'
   check(order.status===(refund?'paid':'held'),'Статус изменился')
   order.status=refund?'refunded':type==='cancel'?'cancelled':'failed'
   if(refund)db.notifications.push({id,text:'Тестовый возврат. Все билеты аннулированы.'})
  }else throw Error('Неизвестная операция')
 }
}
export function receipt(db,r,now,uuid){
 expire(db,now)
 const o=db.orders.find(o=>o.id===r.id)
 if(!o||!r.operation||r.wallet!=='TEST'||r.currency!=='RUB'||r.amount!==o.total)throw Error('Платёж не совпадает с заказом')
 if(o.status==='paid'&&o.operation===r.operation)return
 if(o.status!=='held'||db.orders.some(x=>x.operation===r.operation))throw Error('Операция отклонена')
 const tickets=Array.from({length:o.qty},()=> 'JETUNA-TEST:'+uuid())
 Object.assign(o,{operation:r.operation,status:'paid',tickets})
 db.notifications.push({id:r.id,text:'Тестовая оплата подтверждена. Билеты готовы.'})
}

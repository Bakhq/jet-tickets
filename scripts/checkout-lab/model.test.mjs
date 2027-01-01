import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,apply,receipt,left,expire} from './model.mjs'
function setup(){
 const db=fresh(),id=crypto.randomUUID()
 const act=(type,qty=3,key=id)=>apply(db,{type,id:key,qty,plan:'Start'},0)
 act('setup')
 act('hold')
 return {db,id,act}
}
test('3 tickets, 1 payment, retry and refund',()=>{
 const {db,id,act}=setup()
 act('hold');act('pay');act('pay')
 const [o]=db.orders
 assert.equal(o.total,6000)
 assert.equal(new Set(o.tickets).size,3)
 assert.ok(o.tickets.every(t=>t.startsWith('JETUNA-TEST:')))
 assert.equal(db.notifications.length,1)
 assert.equal(left(db),37)
 act('refund')
 assert.equal(left(db),40)
 assert.throws(()=>act('pay'))
 assert.throws(()=>act('refund'))
})
test('no overbooking or invalid amounts',()=>{
 const {db,id,act}=setup()
 for(const n of [0,-1,1.5,38,'2'])assert.throws(()=>act('hold',n,crypto.randomUUID()))
 const r={id,amount:6000,currency:'RUB',wallet:'TEST',operation:'mock'}
 for(const invalid of [{wallet:'other'},{amount:1},{currency:'USD'},{id:'unknown'}])assert.throws(()=>receipt(db,{...r,...invalid},1,()=>crypto.randomUUID()))
 receipt(db,r,1 ,()=>crypto.randomUUID())
 const other=crypto.randomUUID()
 act('hold',3,other)
 assert.throws(()=>receipt(db,{...r,id:other},2,()=>crypto.randomUUID()))
})
test('expired, declined and cancelled reservations release seats',()=>{
 for(const a of ['fail','cancel','expire']){
  const {db,act}=setup()
  if(a==='expire')expire(db,600000)
  else act(a)
  assert.equal(left(db),40)
  assert.throws(()=>act('pay'))
 }
})

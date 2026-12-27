// Run only against an empty disposable PostgreSQL instance with pg installed.
// Pass the migration file path as argv[2]. Refuse non-loopback hosts.
import pg from 'pg'
import assert from 'node:assert/strict'
import fs from 'node:fs'
assert.equal(process.env.PGHOST,'127.0.0.1')
const pool=new pg.Pool({max:24})
const sql=s=>pool.query(s)
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0')
const event=id(99),tier=id(88)
try{
 await sql(`
 create role anon;create role authenticated;create schema auth;create schema jetuna_private;
 grant usage on schema jetuna_private,auth to authenticated;
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select '{"is_anonymous":false}'::jsonb$$;
 create table auth.users(id uuid primary key);
 insert into auth.users values ${Array.from({length:20},(_,i)=>"('"+id(i+1)+"')").join(',')};
 create table events(id uuid primary key,organizer_id uuid,status text,event_date date,event_time time,
  seat_columns smallint,seat_aisle boolean,moderation_revision bigint,free_registration_enabled boolean);
 create table orders(id uuid primary key,user_id uuid,event_id uuid,status text,subtotal int);
 create table order_items(order_id uuid,tier_id uuid,qty int,price int);
 create table ticket_tiers(id uuid primary key,event_id uuid,sort_order int,capacity int,sold int,price int,archived boolean,
  per_buyer int,starts_at timestamptz,ends_at timestamptz);
 insert into events values('${event}','${id(20)}','active',current_date+2,'18:00',0,false,1,false);
 insert into ticket_tiers values('${tier}','${event}',0,1,0,2000,false,2,null,null);
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 if(process.argv[3]){
  await sql("alter table events add column title text default 'Concert'")
  await sql(fs.readFileSync(process.argv[3],'utf8'))
  if(process.argv[4])await sql(fs.readFileSync(process.argv[4],'utf8'))
 }
 if(process.argv[5]){
  await sql(`create table event_outreach_drafts(id uuid primary key,event_id uuid,owner_id uuid,label text,kind text,amount int);
   insert into event_outreach_drafts values ('${id(60)}','${event}','${id(20)}','JET10','percent',10),
    ('${id(61)}','${event}','${id(20)}','FIX','rub',5000)`)
  await sql(fs.readFileSync(process.argv[5],'utf8'))
 }
 if(process.argv[6])await sql(fs.readFileSync(process.argv[6],'utf8'))
 async function call(uid,op,args={}){
  const c=await pool.connect()
  try{
   await c.query(`begin;set local role authenticated;set local app.uid='${id(uid)}'`)
   const out=await c.query('select public.ticket_hold($1,$2,$3) as data',[event,op,args])
   await c.query('commit')
   return out.rows[0].data
  }catch(e){await c.query('rollback');throw e}finally{c.release()}
 }
 const unit={tier,price:2000}
 const hold=(uid,units=[unit],columns=0)=>call(uid,'hold',{units,columns,revision:1})
 assert.equal((await hold(1)).state,'closed')
 await sql('update events set holds_enabled=true')
 assert.equal((await hold(20)).state,'closed')
 const race=async(units,cols)=>{
  const results=await Promise.all(Array.from({length:16},(_,i)=>hold(i+1,units,cols)))
  assert.equal(results.filter(x=>x.state==='held').length,1)
  assert.equal(results.filter(x=>x.state==='unavailable').length,15)
  return results.findIndex(x=>x.state==='held')+1
 }
 const winner=await race([unit],0),other=winner===1?2:1
 const original=await call(winner,'status')
 if(process.argv[3]){
  const mine=async uid=>(await sql(`begin;set local role authenticated;set local app.uid='${id(uid)}';select public.my_ticket_holds() as items;commit`))[3].rows[0].items
  assert.deepEqual(await mine(other),[])
  const list=await mine(winner)
  assert.equal(list.length,1)
  if(process.argv[4])assert.equal(list[0].hold_id,original.id)
  assert.equal(list[0].subtotal,2000)
  assert.equal(list[0].event_id,event)
 }
 if(process.argv[5]){
  const toggle=async (uid,n,on)=>(await sql(`begin;set local role authenticated;set local app.uid='${id(uid)}';select public.set_promo('${id(n)}',${on}) ok;commit`))[3].rows[0].ok
  const apply=code=>call(winner,'promo',{id:original.id,code})
  assert.equal((await apply('JET10')).state,'invalid_code')
  assert.equal(await toggle(other,60,true),false)
  assert.equal(await toggle(20,60,true),true)
  assert.equal(await toggle(20,61,true),true)
  assert.equal((await apply('jet10')).discount,200)
  assert.equal((await apply('FIX')).discount,2000)
  assert.equal((await apply('')).discount,0)
  assert.equal((await call(other,'promo',{id:original.id,code:'JET10'})).state,'unavailable')
 }
 assert.equal((await hold(winner)).expires,original.expires)
 assert.equal((await call(other,'cancel',{id:original.id})).state,'ready')
 assert.equal((await call(winner,'status')).id,original.id)
 await sql("update jetuna_private.ticket_holds set expires=now()-interval '1 second'")
 assert.equal((await hold(other)).state,'held')
 console.log('PASS 16 simultaneous buyers, last ticket, retry, ownership, expiry')
 await sql('update events set seat_columns=4;update ticket_tiers set capacity=6')
 const seat={...unit,row:2,pos:2}
 const seated=await race([seat],4)
 const second=seated===1?2:1
 assert.equal((await hold(second,[{...seat,pos:1},seat],4)).state,'unavailable')
 assert.equal((await call(second,'status')).units.length,0)
 assert.equal((await hold(second,[{...seat,pos:1}],4)).state,'held')
 const booked=await call(seated,'status')
 assert.equal((await call(seated,'cancel',{id:booked.id})).state,'ready')
 await assert.rejects(hold(seated,[{...seat,pos:3}],4))
 assert.equal((await hold(seated,[{...seat,price:1}],4)).state,'unavailable')
 assert.equal((await hold(seated,[seat,seat],4)).state,'unavailable')
 assert.equal((await hold(seated,[seat,seat,seat],4)).state,'unavailable')
 assert.equal((await hold(seated,[seat],4)).state,'held')
 assert.equal((await call(seated,'cancel',{id:booked.id})).state,'held')
 await sql("update ticket_tiers set ends_at=now()-interval '1 minute'")
 assert.equal((await hold(seated,[seat],4)).state,'unavailable')
 await sql("update ticket_tiers set ends_at=null,sold=1")
 assert.equal((await hold(seated,[seat],4)).state,'unavailable')
 await sql('update ticket_tiers set sold=0')
 const final=await hold(seated,[seat],4)
 const neighbor=await hold(second,[{...seat,pos:1}],4)
 if(process.argv[5]){
  const settings=async data=>(await sql(`begin;set local role authenticated;set local app.uid='${id(20)}';select public.promo_settings('${id(60)}',${data?"'"+JSON.stringify(data)+"'":"null"}) stats;commit`))[3].rows[0].stats
  const config={amount:10,kind:'percent',promo_limit:1,buyer_limit:1}
  await settings({...config,promo_until:'2020-01-01T00:00:00Z'})
  const apply=(user,booking,code='JET10')=>call(user,'promo',{id:booking.id,code})
  assert.equal((await apply(second,neighbor)).state,'invalid_code')
  await settings({...config,promo_from:'2099-01-01T00:00:00Z'})
  assert.equal((await apply(second,neighbor)).state,'invalid_code')
  await settings(config)
  const results=await Promise.all([apply(seated,final),apply(second,neighbor)])
  assert.equal(results.filter(x=>x.discount===200).length,1)
  assert.equal(results.filter(x=>x.state==='invalid_code').length,1)
  assert.equal((await settings()).held,1)
  await apply(second,neighbor,'')
  await apply(seated,final,'')
  assert.equal((await settings()).held,0)
 }
 await sql(`insert into orders values('${id(50)}','${id(seated)}','${event}','pending',1500,'${final.id}');
 insert into order_items values('${id(50)}','${tier}',1,2000)`)
 const paid="update orders set status='paid'"
 await assert.rejects(sql(paid))
 if(process.argv[5]){
  assert.equal((await call(seated,'promo',{id:final.id,code:'JET10'})).discount,200)
  await sql('update orders set subtotal=2000')
  await assert.rejects(sql(paid))
  await sql('update orders set subtotal=1800')
 }else await sql('update orders set subtotal=2000')
 await Promise.all([sql(paid),sql(paid)])
 assert.equal((await sql('select sold from ticket_tiers')).rows[0].sold,1)
 assert.equal((await call(second,'status')).id,neighbor.id)
 assert.equal((await call(seated,'status')).inventory[0].remaining,1)
 assert.equal((await hold(seated,[{...seat,row:1},{...seat,row:1,pos:1}],4)).state,'unavailable')
 assert.equal((await hold(seated,[seat],4)).state,'unavailable')
 assert.equal((await call(seated,'status')).inventory[0].taken.includes('2-2'),true)
 await assert.rejects(sql('update events set seat_columns=3'))
 await assert.rejects(sql('update ticket_tiers set capacity=20'))
 if(process.argv[5]){
  const stats=(await sql(`begin;set local role authenticated;set local app.uid='${id(20)}';select public.promo_settings('${id(60)}','{"kind":"percent","amount":15,"buyer_limit":1}') stats;commit`))[3].rows[0].stats
  assert.deepEqual([stats.used,stats.saved,stats.held],[1,200,0])
  const another=await hold(seated,[{...seat,row:1,pos:1}],4)
  assert.equal(another.state,'held')
  assert.equal((await call(seated,'promo',{id:another.id,code:'JET10'})).state,'invalid_code')
  assert.equal((await call(second,'promo',{id:neighbor.id,code:'JET10'})).discount,300)
  for(let i=0;i<12;i++)await call(second,'promo',{id:neighbor.id,code:'BAD'})
  assert.equal((await call(second,'promo',{id:neighbor.id,code:'BAD'})).state,'slow_down')
  if(process.argv[6]){
   const report=async uid=>{
    const c=await pool.connect()
    try{
     await c.query(`begin;set local role authenticated;set local app.uid='${id(uid)}'`)
     return (await c.query('select public.promo_report($1) data',[event])).rows[0].data
    }finally{await c.query('rollback');c.release()}
   }
   await assert.rejects(report(second),{code:'42501'})
   await sql(`insert into event_outreach_drafts(id,event_id,owner_id,label,kind) values('${id(62)}','${event}','${id(20)}','Guest','guest')`)
   const {rows}=await report(20)
   assert.equal(rows.length,2)
   assert.deepEqual(rows.map(r=>[r.code,r.used,r.saved,r.held]),[['JET10',1,200,1],['FIX',0,0,0]])
   assert.ok(!JSON.stringify(rows).includes(id(second)))
   console.log('PASS owner report, totals, privacy, access denial')
  }
  console.log('PASS promo race, release, dates, usage, buyer cap, rate limit')
 }
 console.log('PASS order matching, duplicate callback, seat resale, protected layout')
 console.log('PASS 16 concurrent seat requests, rollback, stale cancellation, validation, schedule, sold seats')
}finally{await pool.end()}

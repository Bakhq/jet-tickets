import pg from 'pg'
import assert from 'node:assert/strict'
import fs from 'node:fs'
assert.equal(process.env.PGHOST,'127.0.0.1')
const c=new pg.Client()
await c.connect()
const sql=s=>c.query(s)
const one=async s=>(await sql(s)).rows[0]
try{
 const [owner,other,visitor,event,foreign]=[1,2,3,4,5].map(n=>'00000000-0000-4000-8000-00000000000'+n)
 const login=id=>sql("set app.uid='"+id+"'")
 const call=async(op,args={})=>(await c.query('select public.loyalty($1,$2) r',[op,args])).rows[0].r
 await sql(`
 create role authenticated; create role anon;
 create schema auth; create schema jetuna_private;
 grant usage on schema jetuna_private to authenticated;
 create function auth.uid() returns uuid language sql as 'select current_setting(''app.uid'')::uuid';
 create function auth.jwt() returns jsonb language sql as 'select jsonb_build_object(''is_anonymous'',false)';
 create table profiles(id uuid primary key,role text);
 create table organizer_public_profiles(organizer_id uuid,display_name text,published boolean);
 create table events(id uuid primary key,organizer_id uuid,title text,event_date date,status text,slug text);
 create table orders(user_id uuid,event_id uuid,status text,checked_in_at timestamptz);
 create table event_registrations(user_id uuid,event_id uuid);
 insert into profiles values('${owner}','organizer'),('${other}','organizer'),('${visitor}','customer');
 insert into organizer_public_profiles values('${owner}','Studio',true);
 alter table events add column holds_enabled boolean default true;
 insert into events(id,organizer_id,status) values('${event}','${owner}','active');
 create table jetuna_private.ticket_holds(id uuid,event_id uuid,buyer uuid,expires timestamptz,promo text,promo_id uuid,discount bigint);
 create table jetuna_private.held_units(hold_id uuid,unit_price int);
 insert into jetuna_private.ticket_holds values('${foreign}','${event}','${visitor}',now()+interval '10 minutes',null,null,0);
 insert into jetuna_private.held_units values('${foreign}',1500),('${foreign}',500);
 create function jetuna_private.ticket_hold(uuid,text,jsonb) returns jsonb language sql as $$
 select jsonb_build_object('state','held','id',id,'promo',promo) from jetuna_private.ticket_holds where event_id=$1 and buyer=auth.uid()
 $$;
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 await sql('set role authenticated')
 await login(owner)
 const rules={enabled:true,silver:100,gold:150,silver_pct:5,gold_pct:10}
 assert.equal((await call('settings')).enabled,false)
 await call('save',rules)
 await login(visitor)
 await assert.rejects(call('save',rules),{code:'42501'})
 const card=await call('join',{owner})
 assert.equal(card.points,0)
 const args={event,hold:foreign,pct:95}
 assert.equal((await call('apply',args)).pct,0)
 await login(other)
 await call('join',{owner,ref:card.code})
 await assert.rejects(call('apply',args),{code:'22023'})
 await sql(`reset role;insert into orders select id,'${event}','paid',clock_timestamp() from profiles;
 insert into orders select * from orders;set role authenticated`)
 await login(visitor)
 const level=await call('card',{owner})
 assert.deepEqual([level.points,level.friends,level.pct],[150,1,10])
 await call('apply',args)
 await assert.rejects(call('apply',args),{code:'22023'})
 await sql('reset role')
 assert.equal(Number((await one('select discount from jetuna_private.ticket_holds')).discount),200)
 await sql(`update orders set status='refunded' where user_id='${other}';set role authenticated`)
 assert.equal((await call('card',{owner})).pct,5)
 await call('leave',{owner})
 assert.deepEqual(await call('owners'),[])
 console.log('PASS owner controls, tiers, duplicate scans, refunds, referrals, discount isolation and cancellation')
}finally{await c.end()}

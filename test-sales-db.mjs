import pg from 'pg'
import assert from 'node:assert/strict'
import fs from 'node:fs'
assert.equal(process.env.PGHOST,'127.0.0.1')
const c=new pg.Client()
await c.connect()
const sql=s=>c.query(s)
const one=async s=>(await sql(s)).rows[0]
try{
 await sql(`
 create role authenticated; create role anon;
 create schema auth; create schema jetuna_private;
 grant usage on schema jetuna_private to authenticated;
 create function auth.uid() returns uuid language sql as 'select current_setting(''app.uid'')::uuid';
 create function auth.jwt() returns jsonb language sql as 'select jsonb_build_object(''is_anonymous'',false)';
 create table profiles(id uuid,role text);
 create table events(id int,organizer_id uuid);
 create table orders(id int,event_id int,created_at timestamptz,total int,fee int,status text,checked_in_at timestamptz);
 create table order_items(order_id int,tier_id int,tier_name text,qty int);
 create table event_outreach_drafts(event_id int,owner_id uuid,kind text,invite_token uuid,admitted_at timestamptz);
 set app.uid='00000000-0000-4000-8000-000000000001';
 insert into profiles values(auth.uid(),'organizer');
 insert into events values(1,auth.uid()),(2,gen_random_uuid());
 insert into orders values(1,1,now(),4200,200,'paid',now()),(2,1,now(),300,0,'refunded',null),(3,2,now(),900,0,'paid',null),(4,1,now()-interval '10 days',500,0,'paid',null);
 insert into order_items values(1,1,'VIP',1),(1,2,'A',2),(3,1,'Other',1);
 insert into event_outreach_drafts values(1,auth.uid(),'guest',gen_random_uuid(),now());
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 await sql('set role authenticated')
 const {sales_report:r}=await one('select sales_report(7)')
 assert.equal(r.daily.length,1)
 assert.equal(r.daily[0].revenue,4000)
 assert.equal(r.daily[0].checked,1)
 assert.equal(r.tiers.length,2)
 assert.equal(r.guests[0].admitted,1)
 await assert.rejects(sql('select sales_report(8)'),{code:'22023'})
 await sql("set app.uid='00000000-0000-4000-8000-000000000002'")
 await assert.rejects(sql('select sales_report(7)'),{code:'42501'})
 console.log('PASS sales report')
}finally{await c.end()}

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
 create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('is_anonymous',current_setting('app.guest')::boolean)$$;
 create table events(id uuid,organizer_id uuid,title text,event_date date);
 create table orders(id uuid,user_id uuid,event_id uuid,status text,buyer_name text,order_number text,created_at timestamptz,checked_in_at timestamptz);
 create table order_items(order_id uuid,qty int);
 create table event_outreach_drafts(id uuid,event_id uuid,owner_id uuid,kind text,label text,created_at timestamptz,admitted_at timestamptz);
 create table event_registrations(event_id uuid,user_id uuid,created_at timestamptz);
 insert into events values('${id(1)}','${id(10)}','A',current_date),('${id(2)}','${id(10)}','B',current_date),('${id(3)}','${id(11)}','Other',current_date);
 insert into orders values('${id(21)}','${id(7)}','${id(1)}','paid','Buyer','R1',now(),now()),('${id(22)}','${id(7)}','${id(2)}','refunded','Buyer','R2',now(),null),('${id(23)}','${id(7)}','${id(1)}','failed','Failed','R3',now(),null);
 insert into order_items values('${id(21)}',2),('${id(21)}',1);
 insert into event_registrations values('${id(1)}','${id(7)}',now()),('${id(3)}','${id(7)}',now());
 insert into event_outreach_drafts values('${id(31)}','${id(1)}','${id(10)}','guest','Guest',now(),now()),('${id(32)}','${id(1)}','${id(10)}','guest','Guest',now(),null),('${id(33)}','${id(1)}','${id(10)}','percent','SECRET',now(),null);
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 async function list(n,guest=false){
  const c=await pool.connect()
  try{
   await c.query(`begin;set local role authenticated;set local app.uid='${id(n)}';set local app.guest='${guest}'`)
   return (await c.query('select public.participant_list() as data')).rows[0].data
  }finally{await c.query('rollback');c.release()}
 }
 const rows=await list(10)
 assert.equal(rows.length,5)
 assert.equal(rows.find(r=>r.reference==='R1').quantity,3)
 assert.equal(new Set(rows.map(r=>r.person)).size,4)
 assert.equal(rows.filter(r=>r.entered).length,2)
 assert.equal(rows.filter(r=>r.source==='order')[0].person,rows.filter(r=>r.source==='order')[1].person)
 for(const key of [id(7),id(21),'SECRET','Failed','Other','identity_key'])assert.ok(!JSON.stringify(rows).includes(key))
 assert.deepEqual(await list(7),[])
 await assert.rejects(list(10,true),{code:'42501'})
 const other=await list(11)
 assert.equal(other.length,1)
 assert.notEqual(other[0].person,rows.find(r=>r.source==='free').person)
 console.log('PASS ownership, attendees, grouping, privacy, admission, anonymous denial')
}finally{await pool.end()}

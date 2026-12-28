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
 const call=async(op,args={})=>(await c.query('select public.audience_crm($1,$2) r',[op,args])).rows[0].r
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
 insert into events values('${event}','${owner}','A',current_date+2,'active','a'),('${foreign}','${other}','B',current_date+2,'active','b');
 insert into orders select '${visitor}',id,'paid',now() from events;
 insert into orders select * from orders;
 insert into event_registrations select '${visitor}',id from events;
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 await sql('set role authenticated')
 await login(visitor)
 const opts={owner,name:'Test',invite:false,excel:false}
 await call('agree',opts)
 await assert.rejects(call('list'),{code:'42501'})
 await login(owner)
 const [m]=(await call('list')).members
 assert.equal(m.history.length,2)
 assert.equal((await call('export')).members.length,0)
 const invite={member:m.id,event}
 await assert.rejects(call('invite',invite),{code:'42501'})
 await login(visitor)
 await call('agree',{...opts,invite:true,excel:true})
 await login(other)
 assert.equal((await call('list')).members.length,0)
 await assert.rejects(call('invite',{...invite,event:foreign}),{code:'42501'})
 await login(owner)
 await assert.rejects(call('invite',{...invite,event:foreign}),{code:'42501'})
 await call('invite',invite)
 await call('invite',invite)
 assert.equal((await call('export')).members.length,1)
 await login(visitor)
 assert.equal((await call('mine'))[0].events.length,1)
 await call('leave',{owner})
 assert.equal((await call('mine')).length,0)
 await login(owner)
 assert.equal((await call('list')).members.length,0)
 console.log('PASS CRM consent, isolation, visits, opt-out, invites and export')
}finally{await c.end()}

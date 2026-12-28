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
 const call=async(op,args={})=>(await c.query('select public.admin_safety($1,$2) r',[op,args])).rows[0].r
 await sql(`
 create role authenticated; create role anon;
 create schema auth; create schema jetuna_private;
 grant usage on schema jetuna_private to authenticated;
 create function auth.uid() returns uuid language sql as 'select current_setting(''app.uid'')::uuid';
 create function auth.jwt() returns jsonb language sql as 'select jsonb_build_object(''is_anonymous'',false,''aal'',current_setting(''app.aal''))';
 create table profiles(id uuid primary key,role text,is_admin boolean);
 create table events(id uuid primary key,status text,organizer_id uuid,title text,slug text,scheduled boolean default false,publish_at timestamptz);
 create table jetuna_private.admin_changes(actor uuid,action text,target text);
 create schema cron;
 create table cron.job(jobid int,jobname text,active boolean);
 create table cron.job_run_details(jobid int,status text,end_time timestamptz);
 create table jetuna_release_flags(id boolean,moderation_enabled boolean);
 insert into profiles values('${owner}','organizer',true),('${other}','buyer',true),('${visitor}','buyer',false);
 insert into events values('${event}','active','${owner}','Demo','show');
 set app.aal='aal1';
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 await sql('set role authenticated')
 await login(visitor)
 const args={event,category:'details',body:'Wrong event address'}
 assert.ok((await call('report',args)).saved)
 assert.ok((await call('report',args)).duplicate)
 await assert.rejects(call('health'),{code:'42501'})
 await login(other)
 await assert.rejects(call('queue',{state:'open'}),{code:'42501'})
 await sql("set app.aal='aal2'")
 assert.equal((await call('health')).reports,1)
 const [row]=(await call('queue',{state:'open',page:0})).rows
 assert.ok(!('reporter' in row))
 const take={id:row.id,state:'review',previous:'open'}
 await login(owner)
 await assert.rejects(call('decide',take),{code:'42501'})
 await login(other)
 await call('decide',take)
 await assert.rejects(call('decide',take),{code:'40001'})
 const close={id:row.id,state:'resolved',previous:'review'}
 await assert.rejects(call('decide',close),{code:'22023'})
 await call('decide',{...close,reason:'Corrected'})
 await sql("reset role;update events set status='pending_review';update events set status='active'")
 assert.equal((await one('select count(*) n from jetuna_private.admin_changes')).n,'3')
 await sql('set role anon')
 await assert.rejects(call('health'),{code:'42501'})
 console.log('PASS complaints, MFA, separation of duties, audit, optimistic concurrency')
}finally{await c.end()}

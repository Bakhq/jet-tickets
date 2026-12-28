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
 create role anon;create role authenticated;create schema auth;create schema jetuna_private;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('aal',current_setting('app.aal',true),'is_anonymous',false)$$;
 create table profiles(id uuid,is_admin boolean);
 create table events(id uuid primary key default gen_random_uuid(),organizer_id uuid,title text,event_date date default current_date+3,event_time time default '19:30',status text,moderation_revision bigint default 1,free_registration_enabled boolean default false,tier_plan jsonb default '[]');
 create table ticket_tiers(id uuid primary key default gen_random_uuid(),event_id uuid,archived boolean default false,sold int default 0,capacity int,price int);
 create table order_items(tier_id uuid);
 create table jetuna_private.ticket_holds(id uuid,expires timestamptz);
 create table jetuna_private.held_units(hold_id uuid,tier_id uuid);
 insert into profiles values(gen_random_uuid(),true);
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8').split('create extension if not exists pg_cron')[0]+'commit;')
 const create=async interval=>(await one(`insert into events(status,publish_at,scheduled) values('pending_review',now()+interval '${interval}',true) returning *`))
 const e=await create('1 day')
 assert.equal(e.scheduled,false)
 const where=" where id='"+e.id+"'"
 const approve="update events set status='active'"+where
 await assert.rejects(sql(approve),{code:'42501'})
 const admin=await one('select id from profiles')
 await sql(`set app.uid='${admin.id}';set app.aal='aal2'`)
 await sql(approve)
 assert.deepEqual(await one('select status,scheduled from events'+where),{status:'draft',scheduled:true})
 const run=async()=>Number((await one('select jetuna_private.publish_due() n')).n)
 assert.equal(await run(),0)
 await sql("update events set title='changed'"+where)
 assert.equal((await one('select scheduled from events'+where)).scheduled,false)
 await assert.rejects(create('5 days'))
 await sql("update events set status='pending_review',publish_at=now()+interval '1 second'"+where)
 await sql(approve)
 await sql("reset app.uid;select pg_sleep(1.1)")
 assert.equal(await run(),1)
 assert.equal(await run(),0)
 assert.equal((await one('select status from events'+where)).status,'active')
 const tier=await one(`insert into ticket_tiers(event_id,price,capacity) values('${e.id}',2000,10) returning id`)
 await sql(`set app.uid='${admin.id}';update events set status='pending_review',price_requests='[{"id":"${tier.id}","previous":2000,"price":2500}]'${where};insert into order_items values('${tier.id}')`)
 await assert.rejects(sql(approve),{code:'55000'})
 await sql('delete from order_items')
 await sql(approve)
 assert.equal((await one('select price from ticket_tiers')).price,2500)
 console.log('PASS schedule, approval, cancellation, deadline, idempotency, protected pricing')
}finally{await c.end()}

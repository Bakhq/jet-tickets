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
 alter table events add event_time time, add venue text,add city text,add address text;
 alter table orders add created_at timestamptz default now();
 alter table event_registrations add created_at timestamptz default now();
 create table event_favorites(user_id uuid,event_id uuid,created_at timestamptz default now());
 create table jetuna_private.loyalty_cards(owner_id uuid,buyer uuid);
 create function jetuna_private.loyalty(text,jsonb) returns jsonb language sql as $$select '{"points":100}'::jsonb$$;
 insert into jetuna_private.loyalty_cards values('${owner}','${visitor}');
 insert into events(id,status,title,venue,event_date,event_time) select '${event}','active','Show','A',t::date,t::time from (select (now() at time zone 'Europe/Moscow')+interval '4 hours' t) d;
 insert into event_favorites(user_id,event_id) values('${visitor}','${event}');
 insert into event_registrations(user_id,event_id) values('${visitor}','${event}');
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 const feed=async()=> (await one('select public.notification_center() data')).data
 await login(visitor)
 assert.deepEqual((await feed()).events.map(e=>e.hours),[24])
 assert.equal((await feed()).cards[0].points,100)
 await sql("update events set status='draft',venue='Draft'")
 assert.deepEqual((await feed()).events,[])
 await sql("update events set status='active',venue='B',event_date=t::date,event_time=t::time from (select (now() at time zone 'Europe/Moscow')+interval '1 hour' t) d")
 const [notice]=(await feed()).events
 assert.deepEqual([notice.hours,notice.kind,notice.previous.venue,notice.schedule.venue],[2,'change','A','B'])
 await sql("update events set status='cancelled',title='Hidden'")
 await sql('set role authenticated')
 const [cancel]=(await feed()).events
 assert.deepEqual([cancel.kind,cancel.title,cancel.hours],['cancel','Show',null])
 await login(other)
 assert.deepEqual(await feed(),{events:[],cards:[]})
 await sql('set role anon')
 await assert.rejects(feed(),{code:'42501'})
 console.log('PASS notifications, deadlines, duplicate interests, moderation, ownership and cancellation')
}finally{await c.end()}

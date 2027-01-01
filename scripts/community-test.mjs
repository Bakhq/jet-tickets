import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const a='00000000-0000-0000-0000-000000000001', b=a.slice(0,-1)+'2'
const run=s=>db.exec(s)
await run(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('is_anonymous',false)$$;
grant usage on schema auth to authenticated;`)
await run(`create table artists(slug text primary key,published boolean,display_name text,description text);
grant select on artists to authenticated;
insert into artists values('one',true,'artist','bio'),('two',false,'test','');
create table artist_follows(artist_slug text);`)
await run(readFileSync('supabase/migrations/20270101000100_artist_cities.sql','utf8'))
await run(`insert into artist_managers values('one','${b}'); set role authenticated;set app.uid='${a}';`)
const add=slug=>run(`insert into artist_cities values('${slug}','${a}','Москва')`)
await add('one')
await assert.rejects(add('one'))
await assert.rejects(add('two'))
await run("update artist_cities set city='Казань'")
const stats=async()=> (await db.query('select my_artist_dashboard() as d')).rows[0].d
assert.deepEqual(await stats(),[])
await assert.rejects(run("select * from artist_managers"))
await run(`set app.uid='${b}';delete from artist_cities`)
assert.deepEqual((await stats())[0].cities,[{city:'Казань',total:1}])
await run(`set app.uid='${a}';delete from artist_cities;set app.uid='${b}'`)
assert.deepEqual((await stats())[0].cities,[])
await run("reset role")
await run(`create schema jetuna_private;
create table events(id uuid primary key,organizer_id uuid,status text,event_date date,event_time time,venue text,city text,address text,title text,slug text);
create table orders(id uuid primary key,user_id uuid,event_id uuid,status text,checked_in_at timestamptz,payment_provider text default 'manual_sbp');
create table event_registrations(user_id uuid,event_id uuid);
create table event_outreach_drafts(id uuid primary key,owner_id uuid,event_id uuid,label text,kind text);
create table jetuna_private.promo_uses(order_id uuid,promo_id uuid,buyer uuid);
insert into events values('${a}','${a}','active',current_date+1,'18:00','Hall','City','Address','Show','show');
insert into orders values('${a}','${b}','${a}','paid',now()),('${b}','${b}','${a}','paid',null);
insert into event_outreach_drafts values('${a}','${a}','${a}','REF-ABC','rub');
insert into jetuna_private.promo_uses values('${a}','${a}','${b}'),('${b}','${a}','${b}');
create table jetuna_private.audience_reviews (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 author uuid not null references auth.users(id) on delete cascade,
 stars smallint not null check(stars between 1 and 5),
 note text not null check(char_length(note) between 3 and 600),
 state text not null default 'pending' check(state in ('pending','published','rejected')),
 created timestamptz not null default now(), decided timestamptz,
 unique(event_id,author)
);
alter table jetuna_private.audience_reviews enable row level security;
revoke all on jetuna_private.audience_reviews from public,anon,authenticated;
create index audience_reviews_state on jetuna_private.audience_reviews(state,created);
`)
await run(readFileSync('supabase/migrations/20270101190100_community_tools.sql','utf8'))
const rpc=async expr=>(await db.query('select '+expr+' as d')).rows[0].d
const id="'"+a+"'"
const login=uid=>run("set role authenticated;set app.uid='"+uid+"'")
await run("insert into jetuna_private.venue_team(member,event_id) values("+id+","+id+")")
await login(b)
await assert.rejects(rpc("partner_estimate("+id+")"))
await assert.rejects(rpc("venue_desk("+id+",50,true)"))
assert.deepEqual(await rpc('venue_desk()'),[])
const plan=c=>rpc("event_plan("+id+",'"+c+"')")
await plan('going')
assert.deepEqual(await plan('company'),{total:1,company:1,mine:'company'})
await assert.rejects(plan('fake'))
await login(a)
assert.equal((await rpc('venue_desk('+id+',40,true)'))[0].interest,1)
assert.equal((await rpc('partner_estimate('+id+',1,500)')).rows[0].estimate,500)
await login(b)
assert.equal((await plan('clear')).total,0)
await run("reset role;update events set event_date=current_date-1;insert into jetuna_private.audience_reviews(event_id,author,stars,note,state) values("+id+",'"+b+"',5,'Great','published')")
const list=()=>rpc("audience_feedback('list',"+id+")")
assert.equal((await list()).rows[0].scanned,true)
await run("update orders set payment_provider='mock'")
assert.equal((await list()).rows[0].scanned,false)
await login(b)
assert.equal((await rpc("audience_feedback('mine',"+id+")")).eligible,false)
await login(a)
assert.equal((await rpc('partner_estimate('+id+')')).rows[0].estimate,0)
await run("reset role;update orders set payment_provider='manual_sbp',status='refund_requested'")
await login(a)
assert.equal((await rpc('partner_estimate('+id+')')).rows[0].estimate,0)
await run("reset role;update orders set status='refunded'")
assert.equal((await list()).rows[0].scanned,false)
await login(a)
assert.equal((await rpc('partner_estimate('+id+')')).rows[0].estimate,0)
console.log('PASS community, refunds, attendance, permissions')
await db.close()

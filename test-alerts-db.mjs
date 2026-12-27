// Local only: npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4
import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002'
await db.exec(`
create role anon;create role authenticated;create schema auth;create schema jetuna_private;
grant usage on schema jetuna_private,auth to anon,authenticated;
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select '{"is_anonymous":false}'::jsonb$$;
create table auth.users(id uuid primary key);
insert into auth.users values('${a}'),('${b}');
create table events(id uuid primary key,organizer_id uuid,slug text,title text,event_date date,status text,free_registration_enabled boolean);
create table ticket_tiers(event_id uuid,archived boolean,price int,capacity int,sold int,starts_at timestamptz,ends_at timestamptz);
insert into events values('${b}','${b}','test','Test',current_date+5,'active',false);
insert into ticket_tiers values('${b}',false,2000,40,0,now()-interval '1 hour',null);
`)
await db.exec(fs.readFileSync('supabase/migrations/20261227190000_sale_alerts.sql','utf8'))
const list=async()=>(await db.query('select public.my_sale_alerts() as items')).rows[0].items
const set=enabled=>db.query('select public.set_sale_alert($1,$2)',[b,enabled])
const fixture=sql=>db.exec('reset role;'+sql+';set role authenticated')
await db.exec(`set app.uid='${a}';set role anon`)
await assert.rejects(set(true))
await db.exec('set role authenticated')
await set(true);await set(true)
assert.deepEqual((await list()).map(r=>r.state),['waiting'])
await db.exec(`set app.uid='${b}'`)
assert.deepEqual(await list(),[])
await assert.rejects(set(true))
await set(false)
await db.exec(`set app.uid='${a}'`)
await assert.rejects(db.exec(`insert into jetuna_private.sale_openings(event_id) values('${b}')`))
await fixture(`insert into jetuna_private.sale_openings(event_id) values('${b}')`)
assert.equal((await list())[0].state,'open')
await fixture('update ticket_tiers set sold=40')
assert.equal((await list())[0].state,'waiting')
await fixture("update events set status='draft'")
assert.equal((await list())[0].title,null)
await set(false)
assert.deepEqual(await list(),[])
await assert.rejects(set(true))
await fixture("update events set status='active',free_registration_enabled=true")
await assert.rejects(set(true))
console.log('PASS access, duplicate, scope, closed sales, opening, capacity, hidden event, removal, free')
await db.close()

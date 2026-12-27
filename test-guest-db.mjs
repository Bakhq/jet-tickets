// Local test only. Install with npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4
import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`
create role anon;create role authenticated;create schema auth;
create schema jetuna_private;grant usage on schema jetuna_private to authenticated;
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select '{"is_anonymous":false}'::jsonb$$;
create table events(id uuid primary key,organizer_id uuid);
grant usage on schema auth to authenticated;
grant select on events to authenticated;
set app.uid='10000000-0000-4000-8000-000000000001';
insert into events values(auth.uid(),auth.uid());
alter table events add column event_date date default ((now() at time zone 'Europe/Moscow')::date),add column status text default 'active';
`)
await db.exec(fs.readFileSync('supabase/migrations/20261227170000_guest_promo_drafts.sql','utf8'))
await db.exec('set role authenticated')
const add=(kind,label,n)=>db.query("insert into event_outreach_drafts(event_id,kind,label,amount) values('10000000-0000-4000-8000-000000000001',$1,$2,$3)",[kind,label,n])
await add('percent','JET10',10)
await add('guest','Guest',null)
await assert.rejects(add('rub','JET10',50))
await assert.rejects(add('percent','BAD',101))
await db.exec("set app.uid='10000000-0000-4000-8000-000000000002'")
await assert.rejects(add('guest','Other',null))
assert.equal((await db.query('select * from event_outreach_drafts')).rows.length,0)
assert.equal((await db.query('delete from event_outreach_drafts returning id')).rows.length,0)
console.log('PASS SQL')
const pass=async(action,key)=>(await db.query("select public.guest_pass('10000000-0000-4000-8000-000000000001',$1,$2) p",[action,key])).rows[0].p
await db.exec("set app.uid='10000000-0000-4000-8000-000000000001'")
const guest=(await db.query("select id from event_outreach_drafts where kind='guest'")).rows[0].id
const {token}=await pass('issue',guest)
assert.ok(token)
assert.equal((await pass('issue',guest)).token,token)
assert.equal((await pass('inspect',guest)).state,'invalid')
await db.exec("set app.uid='10000000-0000-4000-8000-000000000002'")
assert.equal((await pass('admit',token)).state,'inactive')
await db.exec("set app.uid='10000000-0000-4000-8000-000000000001'")
assert.equal((await pass('inspect',token)).state,'valid')
assert.equal((await pass('admit',token)).state,'accepted')
assert.equal((await pass('admit',token)).state,'used')
assert.equal((await db.query("delete from event_outreach_drafts where kind='guest' returning id")).rows.length,0)
console.log('PASS guest access')
await add('guest','Second',null)
const second=(await db.query("select id from event_outreach_drafts where label='Second'")).rows[0].id
const issued=await pass('issue',second)
await db.exec("reset role;update events set event_date=event_date+1;set role authenticated")
assert.equal((await pass('admit',issued.token)).state,'early')
await db.exec("reset role;update events set status='cancelled';set role authenticated")
assert.equal((await pass('inspect',issued.token)).state,'inactive')
await db.exec("reset role;update events set status='active',event_date=event_date-1;set role authenticated")
await db.query('delete from event_outreach_drafts where id=$1',[second])
assert.equal((await pass('inspect',issued.token)).state,'invalid')
console.log('PASS date, cancellation, revocation')
await db.close()

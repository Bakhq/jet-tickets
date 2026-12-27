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
const owner='10000000-0000-4000-8000-000000000001',staff='10000000-0000-4000-8000-000000000002',other='10000000-0000-4000-8000-000000000003'
await db.exec(`reset role;create table profiles(id uuid primary key,full_name text);
insert into profiles values('${owner}','Owner'),('${staff}','Staff'),('${other}','Other');
alter table events add column title text default 'Test';
insert into events(id,organizer_id) values('${other}','${other}');`)
await db.exec(fs.readFileSync('supabase/migrations/20261227200000_event_team.sql','utf8'))
const login=id=>db.exec(`set role authenticated;set app.uid='${id}'`)
const team=async(op,duty,event=owner,member=staff)=>(await db.query('select public.team_workspace($1,$2) as data',[op,JSON.stringify({event,member,duty})])).rows[0].data
const pass=async(action,key)=>(await db.query('select public.guest_pass($1,$2,$3) as data',[owner,action,key])).rows[0].data
await login(owner)
const id=(await db.query("insert into public.event_outreach_drafts(event_id,label,kind) values(auth.uid(),'Guest','guest') returning id")).rows[0].id
const {token}=await pass('issue',id)
await assert.rejects(team('assign','admin',owner,owner))
await team('assign','manager')
await login(staff)
assert.equal((await team('events')).length,1)
assert.deepEqual(await team('summary'),{guests:1,admitted:0,duty:'manager'})
await assert.rejects(team('summary',null,other))
await assert.rejects(team('assign','admin'))
assert.equal((await pass('admit',token)).state,'inactive')
await login(owner)
await team('assign','gate')
await login(staff)
assert.deepEqual(await team('summary'),{duty:'gate'})
assert.equal((await pass('issue',id)).state,'inactive')
assert.equal((await pass('inspect',token)).state,'valid')
await login(owner)
await team('remove')
await login(staff)
assert.equal((await pass('admit',token)).state,'inactive')
await assert.rejects(team('summary'))
await login(owner)
await team('assign','admin')
await login(staff)
assert.equal((await pass('admit',token)).state,'accepted')
assert.equal((await pass('admit',token)).state,'used')
assert.equal((await team('summary')).log[0].action,'admit')
await assert.rejects(team('remove'))
await login(owner)
const report=await team('summary')
assert.equal(report.members.length,1)
assert.equal(report.admitted,1)
assert.equal(report.log.length,5)
console.log('PASS roles, isolation, revocation between inspection and admission, audit, duplicate')
await db.close()

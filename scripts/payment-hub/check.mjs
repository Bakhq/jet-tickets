import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {sweep,normalize} from './sync.mjs'
const sql=new PGlite()
const id=()=>crypto.randomUUID()
const admin=id(),owner=id(),other=id(),ev=id()
await sql.exec(`
 create role anon;create role authenticated;create role service_role;
 create schema auth;create schema jetuna_private;
 create function auth.jwt() returns jsonb language sql as $$ select current_setting('mock.jwt')::jsonb $$;
 create function auth.uid() returns uuid language sql as $$ select (auth.jwt()->>'sub')::uuid $$;
 create table profiles(id uuid primary key,is_admin bool);
 create table events(id uuid primary key,organizer_id uuid);
 insert into profiles values ('${admin}',true),('${owner}',false),('${other}',false);
 insert into events values ('${ev}','${owner}');
`)
await sql.exec(readFileSync(new URL('../../supabase/migrations/202701010001_payment_hub.sql',import.meta.url),'utf8'))
const as=(sub,aal='aal2',role='authenticated')=>sql.exec(`reset role;set role ${role};set mock.jwt='${JSON.stringify({sub,aal,role})}'`)
const rpc=async(cmd,args={})=>(await sql.query('select public.payment_hub($1,$2,$3) result',[ev,cmd,JSON.stringify(args)])).rows[0].result
const config={provider:'nethouse',link:'https://events.nethouse.ru/test',remote_id:'12'}
await as(admin,'aal1')
await assert.rejects(rpc('save',config))
await as(other)
await assert.rejects(rpc('view'))
await as(admin)
await assert.rejects(rpc('save',{...config,link:'https://nethouse.ru.example.org/'}))
const {config:{version}}=await rpc('save',config)
assert.equal((await rpc("save",{...config,version})).config.version,version)
await assert.rejects(rpc('save',config))
await as(owner)
assert.equal((await rpc('view')).config.link,null)
await assert.rejects(rpc('save',{version,provider:'off'}))
await assert.rejects(rpc('sync',{version}))
await assert.rejects(sql.query('select * from jetuna_private.hub_log'))
const o={event_id:12,id:41,is_canceled:false,is_completed:true,total:{amount:6000,currency:'RUB'}}
const tickets=[1,2,3].map(id=>({id,order_id:41,event_id:12,is_canceled:false,visited_at:[],expires_at:null,sum:{amount:2000,currency:'RUB'}}))
assert.throws(()=>normalize(12,[o],[...tickets,tickets[0]]))
assert.throws(()=>normalize(15,[o],tickets))
assert.equal(normalize(12,[{...o,is_completed:false}],tickets)[0].kind,'pending')
assert.equal(normalize(12,[o],tickets.slice(1))[0].kind,'review')
const env={HUB_OWNER:owner,HUB_EVENT:ev,HUB_NETHOUSE_ID:'12',HUB_TOKEN:'mock',SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fake'}
const mock=async(url,init)=>{
 if(typeof url==='string'){
  const {cmd,args}=JSON.parse(init.body)
  return Response.json(await rpc(cmd,args))
 }
 assert.equal(url.searchParams.get('event_id'),'12')
 const first=!url.searchParams.has('cursor'),orders=url.pathname.endsWith('/orders')
 return Response.json({data:orders?[o]:first?tickets.slice(0,1):tickets.slice(1),meta:{next_cursor:!orders&&first?'next':null}})
}
await as(null,'aal1','service_role')
await assert.rejects(sweep({...env,HUB_OWNER:other},mock))
await sweep(env,mock);await sweep(env,mock)
tickets[0].is_canceled=true
tickets[1].visited_at=[12345]
await sweep(env,mock)
await as(owner)
const data=await rpc('view')
assert.deepEqual(data.history.map(h=>h.kind),['partial','paid','configured'])
assert.deepEqual(data.history[0].tickets.map(t=>t.state),['cancelled','used','valid'])
const note={version,ref:'41',seq:data.history[0].seq,rub:2000}
await assert.rejects(rpc('note_refund',note))
await as(admin)
await rpc('note_refund',note)
await assert.rejects(rpc('note_refund',note))
assert.equal((await rpc('view')).history[0].kind,'refund_note')
console.log('PASS: permissions, amount, pagination, order replay, ticket cancellation, visits and refund notes')
const test=(await rpc('save',{version,provider:'sandbox'})).config.version
const reserve=async qty=>(await rpc('reserve',{version:test,qty})).history[0]
const transition=async(type,row)=>(await rpc(type,{version:test,ref:row.ref,seq:row.seq})).history[0]
const hold=await reserve(3)
assert.equal(hold.rub,6000)
await assert.rejects(reserve(38))
const paid=await transition('pay',hold)
assert.equal(paid.tickets.length,3)
await assert.rejects(transition('pay',hold))
assert.ok((await transition('refund',paid)).tickets.every(t=>t.state==='cancelled'))
assert.equal((await transition('fail',await reserve(40))).kind,'failed')
await sql.close()
console.log('PASS: sandbox reservation, capacity, replay, refund and decline')

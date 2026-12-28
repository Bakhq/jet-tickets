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
 create schema jetuna_private;
 create table events(id uuid default gen_random_uuid(),status text);
 create table jetuna_private.channel_views(event_id uuid,day date,source text,views int default 1,
 primary key(event_id,day,source),constraint channel_views_source_check check(source in ('telegram','instagram','vk','whatsapp')));
 create function jetuna_private.record_event_view(uuid) returns void language sql as 'select null::void';
 insert into events(status) values ('active'),('draft');
 `)
 await sql(fs.readFileSync(process.argv[2],'utf8'))
 for(const source of ['print','email','partner','telegram','print']){
  await c.query('select jetuna_private.record_channel_view(id,$1) from events',[source])
 }
 assert.deepEqual(await one('select count(*)::int channels,sum(views)::int views from jetuna_private.channel_views'),{channels:4,views:5})
 await assert.rejects(sql("select jetuna_private.record_channel_view(id,'other') from events"),{code:'22023'})
 console.log('PASS channels')
}finally{await c.end()}

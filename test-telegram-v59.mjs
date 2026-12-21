import assert from 'node:assert/strict'
import {createHandler,parseUpdate,renderResult} from './supabase/functions/telegram-bot/core.mjs'
const uid='10000000-0000-4000-8000-000000000001',event={id:uid,slug:'test-event',title:'Квартирник <b>тест</b>',event_date:'2027-05-02',event_time:'18:00',city:'Москва',venue:'Зал'}
const hook='h'.repeat(40),worker='w'.repeat(40),token='123456:mock_token_only_0123456789',key='test-service-key'
const vars={TELEGRAM_ENABLED:'true',TELEGRAM_NOTIFICATIONS_ENABLED:'true',TELEGRAM_WEBHOOK_SECRET:hook,TELEGRAM_WORKER_SECRET:worker,TELEGRAM_BOT_TOKEN:token,SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:key}
const calls=[],seen=new Set();let claim=[],payload={events:[event]},blocked=false
const fetcher=async(url,opts)=>{const a=JSON.parse(opts.body);const method=url.split('/').at(-1);calls.push({method,a});if(url.includes('test.invalid')){assert.equal(opts.headers.apikey,key);let response=null;if(method==='telegram_command'){if(seen.has(a.p_update))response={status:'duplicate'};else{seen.add(a.p_update);response={status:({start:'start',afisha:'events',event:'events',subscribe:'subscribed',remind:'reminded',cancel:'cancelled',subscriptions:'subscriptions',stop:'stopped',forget:'stopped',privacy:'privacy',help:'help'})[a.p_command],events:[event]}}}else if(method==='telegram_claim')response=claim;else if(method==='telegram_payload')response=payload;return new Response(JSON.stringify(response),{status:200})}assert.ok(url.startsWith('https://api.telegram.org/bot'+token+'/'));return new Response(JSON.stringify({ok:!blocked,error_code:blocked?403:undefined}),{status:blocked?403:200})}
const handler=createHandler({env:k=>vars[k],fetcher})
const update=(id,text,chatType='private',from=905)=>({update_id:id,message:{chat:{id:905,type:chatType},from:{id:from,is_bot:false},text}})
const req=(data,secret=hook,header='x-telegram-bot-api-secret-token')=>new Request('https://edge.invalid',{method:'POST',headers:{[header]:secret},body:JSON.stringify(data)})
const run=async(data)=>{const r=await handler(req(data));assert.equal(r.status,200);return r.json()}
assert.equal((await handler(req(update(1,'/afisha'),'invalid'))).status,401);assert.equal(calls.length,0)
vars.TELEGRAM_ENABLED='false';assert.equal((await handler(req(update(1,'/afisha')))).status,503);vars.TELEGRAM_ENABLED='true'
assert.deepEqual(await run(update(1,'/subscribe','group')),{ok:true,ignored:true});assert.deepEqual(await run(update(1,'/subscribe','private',91)),{ok:true,ignored:true});assert.equal(calls.length,0)
await run(update(1,'/start'));assert.equal(calls.at(-2).a.p_command,'start');assert.equal(calls.at(-1).method,'sendMessage')
await run(update(2,'/afisha'));assert.equal(calls.at(-1).a.parse_mode,undefined);assert.ok(calls.at(-1).a.reply_markup.inline_keyboard[0][0].url.startsWith('https://jetona.ru/events/'))
await run(update(2,'/afisha'));assert.equal(calls.at(-1).method,'telegram_command')
await run(update(3,'/start r_'+uid));assert.equal(calls.at(-2).a.p_command,'event');assert.equal(calls.at(-2).a.p_event,uid)
await run({update_id:4,callback_query:{id:'callback',from:{id:905},message:{chat:{id:905,type:'private'}},data:'remind:'+uid}});assert.equal(calls.at(-3).a.p_command,'remind');assert.equal(calls.at(-2).method,'answerCallbackQuery')
for(const [id,cmd] of [[5,'subscribe'],[6,'subscriptions'],[7,'stop'],[8,'forget']]){await run(update(id,'/'+cmd));assert.equal(calls.at(-2).a.p_command,cmd)}
assert.equal(parseUpdate(update(9,'/remind bad')).command,'help');assert.equal(parseUpdate(update(9,'hello')),null)
assert.equal(renderResult({status:'duplicate'}),null)
vars.TELEGRAM_NOTIFICATIONS_ENABLED='false';assert.equal((await handler(req({},worker,'x-jetuna-worker-secret'))).status,503);vars.TELEGRAM_NOTIFICATIONS_ENABLED='true'
claim=[{chat_id:'905',kind:'reminder',event_id:uid}];payload=null;let r=await handler(req({},worker,'x-jetuna-worker-secret'));assert.deepEqual(await r.json(),{claimed:1,sent:0,skipped:1,failed:0});assert.equal(calls.at(-1).method,'telegram_payload')
payload={events:[event]};r=await handler(req({},worker,'x-jetuna-worker-secret'));assert.deepEqual(await r.json(),{claimed:1,sent:1,skipped:0,failed:0})
blocked=true;r=await handler(req({},worker,'x-jetuna-worker-secret'));assert.deepEqual(await r.json(),{claimed:1,sent:0,skipped:0,failed:1});assert.equal(calls.at(-1).method,'telegram_remove_blocked')
vars.TELEGRAM_WORKER_SECRET=hook;assert.equal((await handler(req(update(10,'/start')))).status,503)
assert.ok(calls.every(c=>!Object.keys(c.a).some(k=>['email','phone','first_name','last_name','user_metadata'].includes(k))))
console.log('PASS webhook authorization, disabled switches, private-chat validation, duplicate handling, catalog and explicit reminders, unsubscribe, no PII, worker revalidation, blocked-recipient cleanup')

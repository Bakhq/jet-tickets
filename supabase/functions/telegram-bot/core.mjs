// Pure handler (no network until invoked); dependency injection makes tests deterministic.
const SITE='https://jetona.ru'
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG=/^[a-z0-9][a-z0-9-]{0,159}$/i
const COMMANDS=new Set(['start','afisha','subscribe','remind','cancel','subscriptions','stop','forget','privacy','help'])
const HELP='Jetūna — афиша памирского сообщества.\n\n/afisha — ближайшие мероприятия\n/subscribe — получать обновления афиши (не чаще раза в день)\n/subscriptions — мои подписки и напоминания\n/stop — отключить все уведомления\n/forget — удалить подписки и идентификатор чата\n/privacy — о данных\n\nНапоминание можно включить кнопкой под афишей. Продажи билетов отключены.'
const PRIVACY='Для подписок сохраняются только идентификатор вашего личного чата, выбранные события и технический статус отправки. Аккаунт Jetūna, имя, телефон и email не связываются с ботом. /stop или /forget удалят подписки и идентификатор чата из базы Jetūna. Технический номер обновления без привязки к чату хранится до 7 дней. Telegram обрабатывает сообщения по собственным правилам. '+SITE+'/privacy'
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'no-store'}})
const short=(v,n=100)=>String(v??'').replace(/[\r\n\t]+/g,' ').slice(0,n)
const eventUrl=e=>SLUG.test(e.slug||'')?`${SITE}/events/${e.slug}`:`${SITE}/catalog`
const eventDate=e=>`${String(e.event_date||'').split('-').reverse().join('.')} ${String(e.event_time||'').slice(0,5)}`.trim()
const button=(text,callback_data)=>({text,callback_data})
const link=(text,url)=>({text,url})
const msg=(text,rows=[])=>({text,link_preview_options:{is_disabled:true},...(rows.length?{reply_markup:{inline_keyboard:rows}}:{})})
export function parseUpdate(update){
 if(!Number.isSafeInteger(update?.update_id)||update.update_id<0)return null
 const cb=update.callback_query, m=cb?.message||update.message, from=cb?.from||m?.from
 if(m?.chat?.type!=='private'||!Number.isSafeInteger(m.chat.id)||m.chat.id<=0||from?.id!==m.chat.id||from.is_bot===true)return null
 let command='help',event=null,callback=null
 if(cb){
  if(typeof cb.id!=='string'||cb.id.length>128)return null
  callback=cb.id
  const v=String(cb.data||'').match(/^(remind|cancel):([0-9a-f-]{36})$/i)
  if(!v||!UUID.test(v[2]))return null
  command=v[1].toLowerCase();event=v[2].toLowerCase()
 }else{
  const match=String(m.text||'').trim().match(/^\/([a-z]+)(?:@[a-zA-Z0-9_]+)?(?:\s+([^\s]+))?$/)
  if(!match)return null
  command=COMMANDS.has(match[1])?match[1]:'help'
  if(command==='start'&&match[2]?.startsWith('r_')&&UUID.test(match[2].slice(2))){command='event';event=match[2].slice(2).toLowerCase()}
  if(['remind','cancel'].includes(command)){if(!UUID.test(match[2]||''))command='help';else event=match[2].toLowerCase()}
 }
 return {chat:String(m.chat.id),update:String(update.update_id),command,event,callback}
}
function eventMessage(events,title='Ближайшие мероприятия',cancel=false){
 if(!Array.isArray(events)||!events.length)return msg(`${title}\n\nПока нет доступных событий.`,[[link('Открыть афишу',SITE+'/catalog')]])
 const rows=[],lines=[]
 for(const e of events.slice(0,cancel?30:6)){
  if(!UUID.test(e.id||''))continue
  lines.push(`${lines.length+1}. ${short(e.title,cancel?48:100)}\n${eventDate(e)} · ${short(e.city,40)}${cancel?'':e.venue?' · '+short(e.venue,65):''}`)
  rows.push(cancel?[button(`Отменить: ${short(e.title,35)}`,`cancel:${e.id}`)]:[link(`Афиша ${lines.length}`,eventUrl(e)),button('Напомнить',`remind:${e.id}`)])
 }
 return msg(`${title}\n\n${lines.join('\n\n')}\n\n${cancel?'Отменить напоминание можно кнопкой ниже.':'Время — московское. Продажи билетов временно отключены.'}`.slice(0,3950),rows)
}
export function renderResult(result){
 switch(result?.status){
  case 'duplicate':return null
  case 'events':return eventMessage(result.events)
  case 'subscribed':return msg('Подписка включена. Если ближайшая афиша изменится, пришлём обновление не чаще одного раза в день. /subscriptions — управление, /stop — отключить всё.')
  case 'reminded':return msg(`Напоминание включено: ${short(result.events?.[0]?.title)}. Пришлём его примерно за сутки до начала, если афиша опубликована. /subscriptions — управление.`)
  case 'already_sent':return msg('Напоминание по этой афише уже было запланировано к отправке. Повторно его не отправляем.')
  case 'cancelled':return msg('Напоминание отменено.')
  case 'stopped':return msg('Все подписки и напоминания удалены. Новых сообщений не будет, пока вы не включите подписку или напоминание снова.')
  case 'subscriptions':return eventMessage(result.events,`Обновления афиши: ${result.digest?'включены':'отключены'}.\nАктивные напоминания`,true)
  case 'unavailable':return msg('Это мероприятие сейчас недоступно для напоминаний.',[[link('Открыть афишу',SITE+'/catalog')]])
  case 'limit':return msg('Достигнут лимит напоминаний (30). Отмените ненужные через /subscriptions.')
  case 'privacy':return msg(PRIVACY)
  case 'start': case 'help':return msg(HELP,[[link('Афиша Jetūna',SITE+'/catalog')]])
  default:throw Error('Unexpected bot result')
 }
}
const validSecret=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{32,256}$/.test(s)
async function equalSecret(expected,received){
 if(!validSecret(expected)||!validSecret(received))return false
 const enc=new TextEncoder(),[a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(expected)),crypto.subtle.digest('SHA-256',enc.encode(received))]);let diff=0;const aa=new Uint8Array(a),bb=new Uint8Array(b);for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];return diff===0
}
async function readJson(req){
 if(Number(req.headers.get('content-length')||0)>65536)throw Error('Oversize')
 if(!req.body)throw Error('No body')
 const reader=req.body.getReader(),decoder=new TextDecoder();let size=0,text='';try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536)throw Error('Oversize');text+=decoder.decode(value,{stream:true})}text+=decoder.decode();return JSON.parse(text)}finally{await reader.cancel().catch(()=>{})}
}
export function createHandler({env,fetcher=fetch}){
 const get=k=>env(k)
 async function rpc(name,args){
  const url=get('SUPABASE_URL'),key=get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!key)throw Error('Server configuration missing')
  const response=await fetcher(`${url.replace(/\/$/,'')}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:key,authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)})
  if(!response.ok)throw Error('Database request failed');return response.json()
 }
 async function telegram(method,args){
  const token=get('TELEGRAM_BOT_TOKEN');if(!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token||''))throw Error('Bot configuration missing')
  const response=await fetcher(`https://api.telegram.org/bot${token}/${method}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(6000)})
  const data=await response.json().catch(()=>null)
  if(response.ok&&data?.ok===true)return {ok:true}
  return {ok:false,blocked:response.status===403||data?.error_code===403}
 }
 async function deliver(chat,message){const status=await telegram('sendMessage',{chat_id:chat,...message});if(status.blocked)await rpc('telegram_remove_blocked',{p_chat:chat});return status.ok}
 return async req=>{
  if(req.method!=='POST')return json({error:'method'},405)
  if(get('TELEGRAM_ENABLED')!=='true')return json({error:'disabled'},503)
  const hook=get('TELEGRAM_WEBHOOK_SECRET'),worker=get('TELEGRAM_WORKER_SECRET')
  if(!validSecret(hook)||!validSecret(worker)||hook===worker)return json({error:'unavailable'},503)
  const isHook=await equalSecret(hook,req.headers.get('x-telegram-bot-api-secret-token'))
  const isWorker=await equalSecret(worker,req.headers.get('x-jetuna-worker-secret'))
  if(isHook===isWorker)return json({error:'unauthorized'},401)
  try{
   if(isWorker){
    if(get('TELEGRAM_NOTIFICATIONS_ENABLED')!=='true')return json({error:'notifications disabled'},503)
    const jobs=await rpc('telegram_claim',{p_limit:10});let sent=0,skipped=0,failed=0
    if(!Array.isArray(jobs))throw Error('Unexpected jobs')
    for(const job of jobs.slice(0,10)){
     try{
      const payload=await rpc('telegram_payload',{p_chat:job.chat_id,p_kind:job.kind,p_event:job.event_id??null,p_signature:job.signature??null})
      if(!payload?.events?.length){skipped++;continue}
      if(await deliver(job.chat_id,eventMessage(payload.events,job.kind==='reminder'?'Напоминание о мероприятии':'Обновление афиши Jetūna')))sent++;else failed++
     }catch{failed++}
    }
    return json({claimed:jobs.length,sent,skipped,failed})
   }
   let update;try{update=await readJson(req)}catch{return json({error:'invalid body'},400)}
   const parsed=parseUpdate(update);if(!parsed)return json({ok:true,ignored:true})
   const result=await rpc('telegram_command',{p_chat:parsed.chat,p_update:parsed.update,p_command:parsed.command,p_event:parsed.event})
   if(parsed.callback)await telegram('answerCallbackQuery',{callback_query_id:parsed.callback}).catch(()=>{})
   const message=renderResult(result)
   if(message)await deliver(parsed.chat,message)
   return json({ok:true})
  }catch{return json({error:'temporary failure'},503)} // never log payload, token, chat ID or upstream error
 }
}

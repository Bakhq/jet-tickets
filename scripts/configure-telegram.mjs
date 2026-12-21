// Run locally only after owner approves activation. No secrets in command line or repo.
const token=process.env.TELEGRAM_BOT_TOKEN,secret=process.env.TELEGRAM_WEBHOOK_SECRET,project=process.env.SUPABASE_URL
const mode=process.argv[2]||'check'
const username=process.env.TELEGRAM_BOT_USERNAME
if(!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token||'')||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(project||'')||!['check','enable','disable'].includes(mode))throw Error('Missing/invalid configuration or mode')
async function call(method,args={}){try{const r=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});const d=await r.json();if(!r.ok||!d.ok)throw Error();return d.result}catch{throw Error(`Telegram ${method} failed (check credentials and connection privately)`)} }
const me=await call('getMe');if(!me?.username||username&&me.username.toLowerCase()!==username.toLowerCase())throw Error('Unexpected bot identity')
console.log('Verified bot username:',me.username)
if(mode==='enable'){
 if(!username||!(/^[A-Za-z0-9_-]{32,256}$/).test(secret||''))throw Error('Expected username and webhook secret required')
 await call('setMyCommands',{commands:[{command:'start',description:'О боте'},{command:'afisha',description:'Ближайшие мероприятия'},{command:'subscribe',description:'Подписаться на обновления'},{command:'subscriptions',description:'Мои подписки и напоминания'},{command:'stop',description:'Отключить уведомления'},{command:'forget',description:'Удалить подписки и данные'},{command:'privacy',description:'Конфиденциальность'}]})
 await call('setWebhook',{url:project+'/functions/v1/telegram-bot',secret_token:secret,allowed_updates:['message','callback_query'],max_connections:1,drop_pending_updates:false})
}else if(mode==='disable')await call('deleteWebhook',{drop_pending_updates:false})
const info=await call('getWebhookInfo');console.log('Webhook:',info.url===project+'/functions/v1/telegram-bot'?'configured for this project':info.url?'configured elsewhere':'not configured','Pending updates:',info.pending_update_count)

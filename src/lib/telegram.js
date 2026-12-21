// A public username is not a token. Never expose TELEGRAM_BOT_TOKEN or server secrets.
const name=String(import.meta.env.VITE_TELEGRAM_BOT_USERNAME||'').trim()
export const telegramEnabled=import.meta.env.VITE_TELEGRAM_BOT_ENABLED==='true'&&/^[A-Za-z][A-Za-z0-9_]{1,28}bot$/i.test(name)&&name.length<=32
export function telegramUrl(eventId){
 if(!telegramEnabled)return null
 if(eventId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId))return null
 return `https://t.me/${name}${eventId?'?start=r_'+eventId:''}`
}

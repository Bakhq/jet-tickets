// One read-only provider sweep, then a single atomic write to Jetūna's shadow ledger.
import {pathToFileURL} from 'node:url'
const positive=n=>Number.isSafeInteger(n)&&n>0
function requireValue(test){if(!test)throw Error('Unexpected provider response')}
const flag=v=>typeof v==='boolean'
export function normalize(event,orders,tickets,now=Math.floor(Date.now()/1000)){
 const groups=new Map(),seen=new Set()
 for(const o of orders){
  requireValue(positive(o.id)&&o.event_id===event&&!groups.has(o.id)&&flag(o.is_completed)&&flag(o.is_canceled)
   &&o.total?.currency==='RUB'&&Number.isSafeInteger(o.total.amount)&&o.total.amount>=0)
  groups.set(o.id,[])
 }
 for(const t of tickets){
  requireValue(positive(t.id)&&!seen.has(t.id)&&t.event_id===event&&groups.has(t.order_id)
    &&flag(t.is_canceled)&&Array.isArray(t.visited_at)&&t.sum?.currency==='RUB'
    &&Number.isSafeInteger(t.sum.amount)&&t.sum.amount>=0&&(t.expires_at===null||positive(t.expires_at)))
  seen.add(t.id);groups.get(t.order_id).push(t)
 }
 return orders.map(o=>{
  const rows=groups.get(o.id).sort((a,b)=>a.id-b.id)
  const cancelled=o.is_canceled||o.deleted_at!=null
  const remaining=rows.filter(t=>!t.is_canceled&&t.deleted_at==null)
  const kind=cancelled?'cancelled':!o.is_completed?'pending':!rows.length?'review':
    !remaining.length?'cancelled':remaining.length!==rows.length?'partial':
    rows.reduce((a,t)=>a+t.sum.amount,0)!==o.total.amount?'review':o.total.amount?'paid':'free'
  const codes=rows.map(t=>({id:String(t.id),state:cancelled||t.is_canceled||t.deleted_at!=null?'cancelled':
   kind==='review'?'review':!o.is_completed?'pending':t.visited_at.length?'used':
   t.expires_at!==null&&t.expires_at<=now?'expired':'valid'}))
  return {ref:String(o.id),rub:o.total.amount,qty:rows.length,kind,tickets:codes}
 })
}
export async function collect(event,token,request=fetch){
 requireValue(positive(event)&&token)
 let calls=0
 async function list(resource){
  const result=[],used=new Set()
  let cursor
  do{
   if(++calls>50||used.has(cursor))throw Error('Pagination limit')
   used.add(cursor)
   const url=new URL('https://events.nethouse.ru/api/public/v1/'+resource)
   url.searchParams.set('event_id',String(event));url.searchParams.set('limit','100')
   if(cursor)url.searchParams.set('cursor',cursor)
   const r=await request(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)})
   if(!r.ok)throw Error('Nethouse HTTP '+r.status)
   const {data,meta}=await r.json()
   requireValue(Array.isArray(data)&&meta&&(meta.next_cursor===null||typeof meta.next_cursor==='string'))
   result.push(...data);cursor=meta.next_cursor
  }while(cursor)
  return result
 }
 return normalize(event,await list('orders'),await list('orderTickets'))
}
export async function sweep(env,request=fetch){
 const {SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:key,HUB_OWNER:owner_id,HUB_EVENT:ev,HUB_NETHOUSE_ID:remote_id,HUB_TOKEN:token}=env
 requireValue(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)&&key&&owner_id&&ev&&remote_id&&token)
 const rpc=async(cmd,args)=>{
  const r=await request(url+'/rest/v1/rpc/payment_hub',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
   headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({cmd,ev,args:{owner_id,remote_id,...args}})})
  if(!r.ok)throw Error('Hub HTTP '+r.status)
  return r.json()
 }
 const binding=await rpc('binding',{})
 requireValue(binding?.version)
 const rows=await collect(Number(remote_id),token,request)
 await rpc('sync',{...binding,rows})
 return rows.length
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{console.log('Orders processed:',await sweep(process.env))}
 catch(e){console.error(/^Nethouse HTTP |^Hub HTTP /.test(e.message)?e.message:'Sync stopped. Check credentials and provider data.');process.exitCode=1}
}

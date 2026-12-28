export const channels={telegram:'Telegram',whatsapp:'WhatsApp',instagram:'Instagram',vk:'VK',print:'Печать и QR',email:'Email',partner:'Партнёры'}
export function channelFrom(search){
 const source=new URLSearchParams(search).get('utm_source')?.trim().toLowerCase()
 return Object.hasOwn(channels,source)?source:null
}
export function eventLink(slug,source){
 if(!Object.hasOwn(channels,source)||!slug)return ''
 const url=new URL('/events/'+encodeURIComponent(slug),'https://jetona.ru')
 url.searchParams.set('utm_source',source)
 return url.href
}
export function breakdown(records,events){
 const ids=new Set(events.map(e=>e.id))
 const counts=new Map(Object.keys(channels).map(key=>[key,0]))
 for(const row of records){
  if(ids.has(row.event_id)&&counts.has(row.source))counts.set(row.source,counts.get(row.source)+Number(row.views))
 }
 const total=events.reduce((sum,e)=>sum+Number(e.views),0)
 counts.set('other',Math.max(0,total-[...counts.values()].reduce((a,b)=>a+b,0)))
 return [...counts].sort((a,b)=>b[1]-a[1]).map(([key,count])=>({key,count,share:total?100*count/total:0}))
}

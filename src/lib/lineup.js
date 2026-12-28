const clean=s=>String(s||'').trim().normalize('NFC').replace(/\s+/gu,' ').toLowerCase()
export const chronology=(a,b)=>a.rawDate.localeCompare(b.rawDate)||(a.time||'').localeCompare(b.time||'')

// Only group the slug format minted by generateEventSlug and series.
export function sessions(event,events,today) {
 const base=id=>id?.match(/^(evt-[a-z0-9]+)(?:-(?:[2-9]|1[0-2]))?$/)?.[1]
 const key=base(event.id)
 if(!key||!event.organizerId||event.status!=='active')return []
 return events.filter(e=>e.status==='active'&&e.rawDate>=today&&base(e.id)===key&&
  event.organizerId===e.organizerId&&e.title===event.title).sort(chronology)
}
export function placeKey(e) {
 if(!clean(e.venue)||!clean(e.city)||/^(онлайн|online|уточняется|адрес уточняется)$/u.test(clean(e.venue)))return ''
 return JSON.stringify([e.city,e.venue,e.address].map(clean))
}
export const placeUrl=e=>'/venues?'+new URLSearchParams({place:placeKey(e)})
export function venues(events){
 const groups=new Map()
 for(const e of [...events].sort(chronology)){
  const key=placeKey(e)
  if(!key||e.status!=='active')continue
  if(!groups.has(key))groups.set(key,{key,name:e.venue,city:e.city,address:e.address,events:[]})
  groups.get(key).events.push(e)
 }
 return [...groups.values()]
}
export function timing(event){
 const note=(event.notes||[]).join(' ')
 const start=note.match(/начало\s+(?:в\s+)?(\d\d:\d\d)/iu)?.[1]
 const end=note.match(/(?:окончание|завершение)\s+(?:в\s+)?((?:[01]\d|2[0-3]):[0-5]\d)/iu)?.[1]
 if(!end||!event.time||end<=event.time||start&&start!==event.time)return null
 const mins=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5))
 return {end,minutes:mins(end)-mins(event.time)}
}

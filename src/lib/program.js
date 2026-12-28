export function daysInMonth(month) {
  const start = new Date(month+'-01T12:00:00Z')
  const pad = (start.getUTCDay()+6)%7
  const last = new Date(start)
  last.setUTCMonth(last.getUTCMonth()+1,0)
  return [...Array(pad).fill(null), ...Array.from({length:last.getUTCDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))]
}
export function shiftMonth(month,step) {
  const d=new Date(month+'-01T12:00:00Z')
  d.setUTCMonth(d.getUTCMonth()+step)
  return d.toISOString().slice(0,7)
}
export function byDay(events) {
  const groups=new Map()
  for(const event of events) {
    if(!groups.has(event.rawDate)) groups.set(event.rawDate,[])
    groups.get(event.rawDate).push(event)
  }
  return groups
}
export function remaining(event) {
  if(event.freeRegistrationEnabled||!event.priceFrom) return null
  const tiers=event.tiers?.filter(t=>!t.archived)
  if(!tiers?.length||tiers.some(t=>!Number.isSafeInteger(t.capacity)||t.capacity<1||
    !Number.isSafeInteger(t.sold)||t.sold<0||t.sold>t.capacity)) return null
  return tiers.reduce((sum,t)=>sum+t.capacity-t.sold,0)
}

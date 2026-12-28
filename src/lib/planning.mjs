export function shift(value,days){
 if(!value)return ''
 const d=new Date(value.slice(0,10)+'T12:00:00Z')
 d.setUTCDate(d.getUTCDate()+days)
 return d.toISOString().slice(0,10)+value.slice(10)
}
export function series(row,count,step){
 if(!Number.isInteger(count)||count<2||count>12||![1,7,14,28].includes(step))throw Error('Invalid series')
 return Array.from({length:count},(_,i)=>{
  const days=i*step
  return {...row,slug:i?row.slug+'-'+(i+1):row.slug,event_date:shift(row.event_date,days),
   publish_at:shift(row.publish_at,days)||null,
   tier_plan:row.tier_plan.map(t=>({...t,start:shift(t.start,days),end:shift(t.end,days)}))}
 })
}
export function forecast(tiers,percent,count){
 let capacity=0,gross=0,expected=0
 for(const tier of tiers){
  const qty=Number(tier.qty??tier.capacity),price=Number(tier.price)
  if(tier.archived||!Number.isInteger(qty)||!Number.isInteger(price)||qty<1||price<1||price>1000000||qty>1000000)continue
  capacity+=qty
  gross+=qty*price
  expected+=Math.round(qty*percent/100)*price
 }
 return {capacity:capacity*count,gross:gross*count,expected:expected*count}
}

// Custom sessions share the original sale windows shifted by calendar days.
// Later same-day sessions keep the first session's sales cutoff.
export function customSeries(row,count,slots) {
 if(!Number.isInteger(count)||count<2||count>12)throw Error('Invalid series')
 let prev=row.event_date+'T'+row.event_time
 return Array.from({length:count},(_,i)=>{
  const stamp=i?slots?.[i-1]:prev
  if(!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(stamp)||
     !Number.isFinite(Date.parse(stamp+'Z'))||new Date(stamp+'Z').toISOString().slice(0,16)!==stamp||
     (i>0&&stamp<=prev))throw Error('Сеансы должны идти в порядке возрастания даты и времени.')
  prev=stamp
  const days=(Date.parse(stamp.slice(0,10))-Date.parse(row.event_date))/86400000
  return {...row,slug:i?row.slug+'-'+(i+1):row.slug,event_date:stamp.slice(0,10),event_time:stamp.slice(11),
   publish_at:shift(row.publish_at,days)||null,
   tier_plan:row.tier_plan.map(t=>({...t,start:shift(t.start,days),end:shift(t.end,days)}))}
 })
}

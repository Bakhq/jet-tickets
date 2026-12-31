export function walletRows(tickets,query){
  const groups=new Map()
  const term=query.trim().toLowerCase().replace(/^№\s*/,'')
  for(const ticket of tickets){
    if(ticket.rawStatus!=='paid')continue
    const key=ticket.eventId||ticket.id
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(ticket)
  }
  for(const group of groups.values())group.sort((a,b)=>String(a.orderNumber).localeCompare(String(b.orderNumber),'ru',{numeric:true}))
  return tickets.filter(t=>[t.eventTitle,t.venue,t.date,t.orderNumber].some(v=>String(v??'').toLowerCase().includes(term)))
    .map(ticket=>({ticket,group:groups.get(ticket.eventId||ticket.id)||[]}))
}

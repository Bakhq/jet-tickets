export function attendance(rows){
 const groups={order:{checked:0,left:0},guest:{checked:0,left:0}}
 const timeline=new Map()
 let free=0,refunds=0,refundEntries=0
 for(const r of rows){
  if(r.source==='free'){free++;continue}
  if(r.source==='order'&&r.state!=='paid'){
   refunds++
   if(r.entered)refundEntries++
   continue
  }
  const group=groups[r.source]
  if(!group)continue
  if(!r.entered){group.left++;continue}
  group.checked++
  const at=Date.parse(r.entered)
  if(!Number.isFinite(at))continue
  const start=Math.floor(at/900000)*900000
  timeline.set(start,(timeline.get(start)||0)+1)
 }
 const bins=[...timeline].sort(([a],[b])=>a-b)
 const peak=bins.reduce((best,item)=>item[1]>best[1]?item:best,[null,0])
 const checked=groups.order.checked+groups.guest.checked
 const left=groups.order.left+groups.guest.left
 return {groups,checked,left,free,refunds,refundEntries,bins,peak}
}

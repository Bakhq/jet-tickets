const seats=e=>Math.max(0,Number(e.capacity||0)-Number(e.sold||0))
export function reportRows(events,sort){
 const rows=[...events]
 if(sort==='sold')rows.sort((a,b)=>b.sold-a.sold)
 if(sort==='remaining')rows.sort((a,b)=>(a.capacity?seats(a):Infinity)-(b.capacity?seats(b):Infinity))
 return rows
}
export function eventReport(rows,styles){
 const cell=value=>{
   const text=String(value??'').replace(/[\r\n\t]/g,' ')
   return '"'+(/^[\s\u200B]*[=+@-]/.test(text)?"'":'')+text.replace(/"/g,'""')+'"'
 }
 return '\uFEFF'+[['Событие','Дата','Статус','Вместимость','Продано','Вместимость минус продажи','По текущим ценам, ₽'],
 ...rows.map(e=>[e.title,e.rawDate,styles[e.status]?.label||e.status,e.capacity||'',e.sold,e.capacity?seats(e):'',e.revenue])]
 .map(row=>row.map(cell).join(';')).join('\r\n')
}
export function downloadReport(rows,styles){
 const url=URL.createObjectURL(new Blob([eventReport(rows,styles)],{type:'text/csv;charset=utf-8'}))
 const link=document.createElement('a')
 link.href=url
 link.download='jetuna-events.csv'
 document.body.append(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}

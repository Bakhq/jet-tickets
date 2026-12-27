function csvCell(value){
 const str=String(value??'').replace(/[\x00-\x1f]/g,' ').trim()
 const safe=/^[=+@-]/.test(str)?"'"+str:str
 return '"'+safe.replaceAll('"','""')+'"'
}

export function download(id,rows,prefix='promos'){
 const text=rows.map(row=>row.map(csvCell).join(';')).join('\r\n')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}))
 link.download=prefix+'-'+id+'.csv'
 document.body.appendChild(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

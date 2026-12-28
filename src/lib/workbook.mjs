// Small, uncompressed OOXML package. All external strings are literal inline cells.
const encode=s=>new TextEncoder().encode(s)
function zip(files){
 const local=[],central=[]
 let offset=0,size=0
 const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),...word(n>>>16)]
 for(const [path,xml] of Object.entries(files)){
  const name=encode(path),data=encode(xml)
  let crc=-1
  for(const byte of data){
   crc^=byte
   for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  const fields=[...word(20),0,0,0,0,0,0,33,0,...long(~crc),...long(data.length),...long(data.length),...word(name.length),0,0]
  local.push(Uint8Array.from([80,75,3,4,...fields,...name]),data)
  const entry=Uint8Array.from([80,75,1,2,20,0,...fields,...Array(10).fill(0),...long(offset),...name])
  central.push(entry)
  size+=entry.length
  offset+=30+name.length+data.length
 }
 const count=word(central.length)
 return new Blob([...local,...central,Uint8Array.from([80,75,5,6,0,0,0,0,...count,...count,...long(size),...long(offset),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
const escape=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function workbook(sheets){
 const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',main=ns+'spreadsheetml/2006/main'
 const links=items=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+items.map(([type,target],i)=>'<Relationship Id="r'+i+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>'
 const files={'_rels/.rels':links([['officeDocument','xl/workbook.xml']])}
 const paths=sheets.map((_,i)=>'worksheets/sheet'+(i+1)+'.xml')
 files['xl/_rels/workbook.xml.rels']=links(paths.map(p=>['worksheet',p]))
 files['[Content_Types].xml']='<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+['workbook.xml',...paths].map((p,i)=>'<Override PartName="/xl/'+p+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+(i?'worksheet':'sheet')+'.main+xml"/>').join('')+'</Types>'
 files['xl/workbook.xml']='<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+sheets.map(([name],i)=>'<sheet name="'+escape(name)+'" sheetId="'+(i+1)+'" r:id="r'+i+'"/>').join('')+'</sheets></workbook>'
 sheets.forEach(([,rows],i)=>{
  files['xl/'+paths[i]]='<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="16" width="22" customWidth="1"/></cols><sheetData>'+rows.map(row=>'<row>'+row.map(v=>Number.isFinite(v)?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+escape(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>'
 })
 return zip(files)
}

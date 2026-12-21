export const monthLabel=month=>new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'))
export function shiftMonth(month,offset){const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,7)}
export function monthDays(month){
 const first=new Date(month+'-01T12:00:00Z'),pad=(first.getUTCDay()+6)%7
 const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1,0)
 return [...Array(pad).fill(null),...Array.from({length:last.getUTCDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))]
}
const esc=s=>String(s??'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;')
const fold=line=>{let out='',len=0;for(const c of line){const bytes=new TextEncoder().encode(c).length;if(len+bytes>75){out+='\r\n ';len=1}out+=c;len+=bytes}return out}
export function eventIcs(event){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(event.rawDate||''))return null
 const day=event.rawDate.replaceAll('-',''),time=/^\d{2}:\d{2}$/.test(event.time||'')?event.time.replace(':','')+'00':null
 const url='https://jetona.ru/events/'+encodeURIComponent(event.id)
 const utcTime=time&&['Москва','Санкт-Петербург'].includes(event.city)?new Date(event.rawDate+'T'+event.time+':00+03:00').toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'):null
 // Known Moscow-zone cities use UTC; others preserve the advertised local time.
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Jetuna//Calendar//RU','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+esc(event.dbId||event.id)+'@jetona.ru','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),utcTime?'DTSTART:'+utcTime:time?'DTSTART:'+day+'T'+time:'DTSTART;VALUE=DATE:'+day,'SUMMARY:'+esc(event.title),'LOCATION:'+esc([event.city,event.venue,event.address].filter(Boolean).join(', ')),'DESCRIPTION:'+esc('Время указано по месту проведения. Продажа билетов временно недоступна. '+url),'URL:'+url,'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n')
}
export function downloadEventIcs(event){const contents=eventIcs(event);if(!contents)return;const url=URL.createObjectURL(new Blob([contents],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='jetuna-event.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

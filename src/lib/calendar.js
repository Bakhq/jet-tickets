export const monthLabel=month=>new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'))
export function shiftMonth(month,offset){const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,7)}
export function monthDays(month){
 const first=new Date(month+'-01T12:00:00Z'),pad=(first.getUTCDay()+6)%7
 const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1,0)
 return [...Array(pad).fill(null),...Array.from({length:last.getUTCDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))]
}
const esc=s=>String(s??'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;')
const fold=line=>{let out='',len=0;for(const c of line){const bytes=new TextEncoder().encode(c).length;if(len+bytes>75){out+='\r\n ';len=1}out+=c;len+=bytes}return out}
export function eventIcs(event,minutes=0){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(event.rawDate||''))return null
 const day=event.rawDate.replaceAll('-',''),time=/^\d{2}:\d{2}$/.test(event.time||'')?event.time.replace(':','')+'00':null
 const url='https://jetona.ru/events/'+encodeURIComponent(event.id)
 const utcTime=time&&['Москва','Санкт-Петербург'].includes(event.city)?new Date(event.rawDate+'T'+event.time+':00+03:00').toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'):null
 const note=(event.notes||[]).join(' ')
 const end=note.match(/(?:окончание|завершение)\s+(?:в\s+)?([01]\d|2[0-3]):([0-5]\d)/iu)
 const endClock=end&&end[1]+':'+end[2]
 const finish=time&&endClock&&endClock>event.time?['DTEND:'+(utcTime?new Date(event.rawDate+'T'+endClock+':00+03:00').toISOString().replace(/[-:]/g,'').slice(0,15)+'Z':day+'T'+endClock.replace(':','')+'00')]:[]
 const alarm=time&&[30,60,180,1440].includes(minutes)?['BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT'+minutes+'M','DESCRIPTION:'+esc(event.title),'END:VALARM']:[]
 // Known Moscow-zone cities use UTC; others preserve the advertised local time.
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Jetuna//Calendar//RU','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+esc(event.dbId||event.id)+'@jetona.ru','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),utcTime?'DTSTART:'+utcTime:time?'DTSTART:'+day+'T'+time:'DTSTART;VALUE=DATE:'+day,...finish,'SUMMARY:'+esc(event.title),'LOCATION:'+esc([event.city,event.venue,event.address].filter(Boolean).join(', ')),'DESCRIPTION:'+esc('Время указано по месту проведения. '+url),'URL:'+url,...alarm,'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n')
}
export function downloadEventIcs(event,minutes=0){const contents=eventIcs(event,minutes);if(!contents)throw Error('Missing date');const url=URL.createObjectURL(new Blob([contents],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='jetuna-event.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

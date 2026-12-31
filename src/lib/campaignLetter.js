export function partnerCode(search){
 const p=new URLSearchParams(search)
 const code=p.get('partner')||''
 return p.get('utm_source')==='partner'&&/^REF-[A-Z0-9_-]{3,26}$/.test(code)?code:''
}
export function eventUrl(slug,code){
 const url=new URL('/events/'+encodeURIComponent(slug)+'/','https://jetona.ru')
 if(code?.startsWith('REF-')){
  url.searchParams.set('utm_source','partner')
  url.searchParams.set('partner',code)
 }else url.searchParams.set('utm_source','email')
 return url.href
}
export function giftCode(){
 return 'GIFT-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()
}
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function letter(event,slug,row){
 const gift=row?.label.startsWith('GIFT-')
 const subject=gift?'Подарочный сертификат':row?'Скидка на событие':'Приглашение на событие'
 const url=eventUrl(slug,row?.label)
 const discount=row?'<p>Скидка '+Number(row.amount)+(row.kind==='rub'?' ₽':' %')+'</p><p style="font-size:20px;overflow-wrap:anywhere"><b>'+escape(row.label)+'</b></p><p>Введите код при бронировании. '+(gift?'Код одноразовый. Неиспользованная часть скидки не переносится. ':'')+'Код не является билетом и не резервирует место.</p>':''
 const html='<!doctype html><html lang="ru"><meta charset="utf-8"><body style="background:#f8f6ef;color:#103c36;padding:20px;font:16px/1.5 Arial,sans-serif"><main style="max-width:520px;margin:auto;background:white;border-radius:20px;padding:24px"><header style="background:#073f36;color:#a6f6dd;padding:20px;border-radius:14px;font-size:26px">◇ Jetūna</header><p>'+subject+'</p><h2>'+escape(event.title)+'</h2><p>'+escape(event.rawDate?.split('-').reverse().join('.')||'')+'</p>'+discount+'<a style="color:#07574c;font-weight:bold" href="'+escape(url)+'">Открыть афишу →</a></main></body></html>'
 return {subject,html,url}
}
function base64(text){
 return btoa(Array.from(new TextEncoder().encode(text),c=>String.fromCharCode(c)).join(''))
}
export function draft({subject,html}){
 return ['X-Unsent: 1','Subject: =?UTF-8?B?'+base64('Jetūna · '+subject)+'?=','MIME-Version: 1.0','Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',...base64(html).match(/.{1,76}/g),''].join('\r\n')
}

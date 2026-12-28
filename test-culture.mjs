import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {eventIcs,monthDays,shiftMonth} from './src/lib/calendar.js'
assert.equal(shiftMonth('2026-12',1),'2027-01');assert.equal(monthDays('2028-02').filter(Boolean).length,29)
const owner='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',eventId='10000000-0000-4000-8000-000000000003'
const event={id:eventId,slug:'culture-test',title:'Тестовый квартирник',organizer_id:owner,category:'Концерт',event_date:new Date(Date.now()+20*86400000).toISOString().slice(0,10),event_time:'18:00',city:'Москва',venue:'Тестовый зал',status:'active',free_registration_enabled:false,age_rating:'12+',notes:[],gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[{id:'10000000-0000-4000-8000-000000000004',price:1500,name:'Билет',capacity:0,sold:0,sort_order:0}]}
assert.match(eventIcs({id:'culture-test',title:'Тест',rawDate:'2027-05-02',time:'18:00',city:'Москва'}),/DTSTART:20270502T150000Z/)
console.log('PASS calendar math and Moscow ICS time')
let artist={slug:'test-artist',display_name:'Тестовый артист',description:'Музыкальный вечер',published:true}
let review=null;const writes=[],errors=[]
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4179'
async function setup(uid,verified=true){
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true})
 const user=uid?{id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false,factors:uid===admin?[{id:'10000000-0000-4000-8000-000000000099',factor_type:'totp',status:'verified'}]:[]}:null
 if(uid){const token=[{alg:'HS256',typ:'JWT'},{sub:uid,aal:uid===admin&&verified?'aal2':'aal1',exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.synthetic_signature';await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),{access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})}
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/rpc/record_event_view')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/events')return send([event])
  if(url.pathname==='/rest/v1/profiles')return send([{id:uid,role:'organizer',is_admin:uid===admin}])
  if(url.pathname==='/auth/v1/user')return send(user)
  if(url.pathname==='/rest/v1/artists'){
   if(method==='PATCH'||method==='POST'){writes.push(url.pathname);artist={...artist,...req.postDataJSON()};return r.fulfill({status:204,headers})}
   return send(artist.published||uid===admin?[artist]:[])
  }
  if(url.pathname==='/rest/v1/artist_events')return send([{artist_slug:artist.slug,event_id:eventId}])
  if(url.pathname==='/rest/v1/organizer_review_requests'){
   if(method==='POST'){writes.push(url.pathname);review={id:'review-1',organizer_id:uid,status:'pending',created_at:new Date().toISOString(),...req.postDataJSON()};return r.fulfill({status:204,headers})}
   if(method==='PATCH'){writes.push(url.pathname);review={...review,status:req.postDataJSON().status};return send([{id:review.id}])}
   return send(review?[review]:[])
  }
  if(method!=='GET')writes.push(url.pathname)
  return send([])
 })
 return page
}
try{
 const guest=await setup(null)
 await guest.goto(host+'/calendar');await guest.getByRole('link',{name:/Тестовый квартирник/}).waitFor()
 const download=guest.waitForEvent('download');await guest.getByRole('button',{name:'Добавить в мой календарь'}).click();assert.equal((await download).suggestedFilename(),'jetuna-event.ics')
 await guest.getByRole('button',{name:'Следующий месяц'}).click();await guest.getByText('На эту дату событий пока нет').waitFor()
 assert.equal(await guest.evaluate(()=>document.body.scrollWidth===innerWidth),true);console.log('PASS calendar navigation, download and mobile layout')
 await guest.goto(host+'/artists');await guest.getByRole('link',{name:/Тестовый артист/}).click();await guest.getByRole('heading',{name:'Тестовый артист',level:1}).waitFor();await guest.getByRole('link',{name:/Тестовый квартирник/}).waitFor();console.log('PASS artist detail with linked event')
 await guest.goto(host+'/checkout');await guest.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor()
 await guest.goto(host+'/admin/moderation');await guest.waitForURL('**/auth');console.log('PASS checkout disabled and guest admin access rejected')
 const org=await setup(owner);await org.goto(host+'/organizer/review');await org.getByLabel('Публичное название команды').fill('Тестовая команда');await org.getByLabel('О команде и публичных мероприятиях').fill('Тестовое описание команды');await org.getByRole('button',{name:'Отправить на проверку'}).click();await org.getByRole('heading',{name:'Заявка на рассмотрении'}).waitFor()
 await org.goto(host+'/admin/moderation');await org.waitForURL(host+'/');console.log('PASS organizer application and admin access denied')
 const challenge=await setup(admin,false)
 await challenge.goto(host+'/admin/moderation')
 await challenge.getByLabel('Одноразовый код').waitFor()
 assert.equal(await challenge.getByRole('button',{name:'Одобрить',exact:true}).count(),0)
 await challenge.close()
 const editor=await setup(admin);await editor.goto(host+'/admin/moderation');await editor.getByRole('button',{name:'Одобрить',exact:true}).click();await editor.getByRole('status').filter({hasText:'Заявка одобрена'}).waitFor();assert.equal(review.status,'approved')
 await editor.getByRole('button',{name:'Тестовый артист',exact:true}).click();await editor.getByLabel('Имя артиста').fill('Артист — обновлено');await editor.getByRole('button',{name:'Сохранить',exact:true}).click();await editor.getByRole('status').filter({hasText:'Страница сохранена'}).waitFor();assert.equal(artist.display_name,'Артист — обновлено');console.log('PASS admin review and artist editing')
 assert.ok(writes.every(x=>['/rest/v1/artists','/rest/v1/organizer_review_requests'].includes(x)));assert.deepEqual(errors,[]);console.log('PASS no order, payment or event writes; no runtime errors')
}finally{await browser.close()}

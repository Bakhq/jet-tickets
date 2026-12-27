import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4179'
const owner='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',eventId='10000000-0000-4000-8000-000000000003'
let event={id:eventId,slug:'platform-test',title:'Тестовая афиша',organizer_id:owner,category:'Концерт',event_date:new Date(Date.now()+20*86400000).toISOString().slice(0,10),event_time:'18:00',city:'Москва',venue:'Тестовый зал',status:'active',free_registration_enabled:false,age_rating:'12+',notes:[],gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',moderation_revision:0,moderation_note:'',ticket_tiers:[]}
const views=[],writes=[],errors=[]
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
async function setup(uid){
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
 const user=uid?{id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false,
   factors:uid===admin?[{id:'10000000-0000-4000-8000-000000000004',factor_type:'totp',status:'verified'}]:[]}:null
 if(uid){const token=[{alg:'HS256',typ:'JWT'},{sub:uid,aal:uid===admin?'aal2':'aal1',exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.synthetic_signature';await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),{access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})}
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/rpc/record_event_view'){views.push(req.postDataJSON());return r.fulfill({status:204,headers})}
  if(url.pathname==='/rest/v1/rpc/workspace_analytics')return send({days:30,start:'2026-11-22',end:'2026-12-21',events:[],daily:[]})
  if(url.pathname==='/rest/v1/rpc/admin_platform_stats')return send({active_events:event.status==='active'?1:0,pending_events:event.status==='pending_review'?1:0,artists:1,pending_organizers:0,views_30d:views.length,favorites:0,registrations:0,top_events:[]})
  if(uid===admin && url.pathname==='/rest/v1/rpc/admin_pro' && req.postDataJSON().op==='overview')
    return send({people:[],home:{revision:0,intro:'',featured:null},log:[]})
  if(uid===admin && url.pathname==='/rest/v1/rpc/ticket_inventory' && req.postDataJSON().op==='list')
    return send(event.ticket_tiers)
  if(url.pathname==='/rest/v1/events'){
   if(method==='POST'||method==='PATCH'){
    const data=req.postDataJSON();writes.push({uid,method,path:url.pathname,data,query:url.search});event={...event,...data,moderation_revision:event.moderation_revision+1}
    return send(req.headers().accept?.includes('vnd.pgrst.object')?event:[event])
   }
   const filters=url.searchParams.get('status');return send((filters&&filters!=='eq.'+event.status)?[]:[event])
  }
  if(url.pathname==='/rest/v1/organizer_event_summary')return send([{event_id:event.id,organizer_id:owner,title:event.title,event_date:event.event_date,status:event.status,sold:0,capacity:0,revenue:0}])
  if(url.pathname==='/rest/v1/profiles')return send([{id:uid,role:'organizer',is_admin:uid===admin}])
  if(url.pathname==='/auth/v1/user')return send(user)
  if(method!=='GET')writes.push({uid,method,path:url.pathname})
  return send([])
 })
 return page
}
try{
 const guest=await setup(null)
 await guest.goto(host+'/events/platform-test');await guest.getByRole('heading',{name:'Тестовая афиша'}).waitFor()
 await guest.waitForTimeout(300)
 assert.deepEqual(views,[{p_event_id:eventId}])
 await guest.reload();await guest.getByRole('heading',{name:'Тестовая афиша'}).waitFor();await guest.waitForTimeout(200);assert.equal(views.length,1);console.log('PASS page view only event ID; same-tab refresh not counted')
 await guest.goto(host+'/admin');await guest.waitForURL('**/auth')
 await guest.goto(host+'/checkout');await guest.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor()
 await guest.goto(host+'/install');await guest.getByRole('heading',{name:'Jetūna всегда под рукой'}).waitFor();assert.equal(await guest.evaluate(()=>document.body.scrollWidth===innerWidth),true);console.log('PASS guest admin rejected, checkout locked and install page mobile')
 const org=await setup(owner)
 await org.goto(host+'/organizer/events/'+eventId+'/edit');await org.getByLabel('Название события').fill('Изменённая афиша')
 const image = {name:'cover.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')}
 await org.locator('input[type=file]').setInputFiles(image)
 const original = await org.getByAltText('Превью обложки').getAttribute('src')
 const chooser = org.waitForEvent('filechooser')
 await org.getByRole('button',{name:'Заменить'}).click()
 await (await chooser).setFiles({...image,name:'cover-2.png'})
 await org.waitForFunction(old=>document.querySelector('img[alt="Превью обложки"]').src!==old,original)
 await org.getByRole('button',{name:'Удалить',exact:true}).click()
 const time=org.getByLabel('Время начала')
 await time.fill('25:80')
 await org.getByRole('button',{name:'Отправить на модерацию'}).click()
 await org.getByText('Укажите время начала от 00:00 до 23:59.').waitFor()
 await time.fill('18:00')
 const date=org.getByLabel('Дата',{exact:true})
 await date.fill('31.02.2028')
 await org.getByRole('button',{name:/Снять с публикации/}).click()
 await org.getByText(/Укажите существующую дату/).waitFor()
 await date.fill(event.event_date.split('-').reverse().join('.'))
 await org.getByRole('button',{name:'Предпросмотр афиши'}).click()
 await org.getByRole('heading',{name:'Изменённая афиша'}).waitFor()
 assert.equal(writes.filter(w=>w.uid===owner).length,0)
 await org.getByRole('button',{name:'Отправить на модерацию'}).click()
 await org.getByText('Афиша отправлена на модерацию.',{exact:false}).waitFor()
 assert.equal(await org.getByRole('button',{name:'Отправить на модерацию'}).isDisabled(),true)
 assert.deepEqual(writes.filter(w=>w.uid===owner).map(w=>w.data.status),['draft','pending_review'])
 await org.waitForURL('**/organizer');await org.getByText('На модерации',{exact:true}).filter({visible:true}).waitFor();console.log('PASS organizer edits go to draft then pending; dashboard status')
 await org.goto(host+'/admin');await org.waitForURL(host+'/')
 const editor=await setup(admin);await editor.goto(host+'/admin');await editor.getByRole('heading',{name:'Управление Jetūna'}).waitFor();await editor.getByRole('button',{name:'Одобрить и опубликовать'}).click();await editor.getByText('Афиша опубликована. Продажи по-прежнему закрыты.').waitFor();assert.equal(event.status,'active');assert.match(writes.at(-1).query,/moderation_revision=eq\./);console.log('PASS administrator approves exact event revision')
 assert.ok(writes.every(w=>w.path==='/rest/v1/events'));assert.deepEqual(errors,[]);console.log('PASS no order, payment or ticket-tier writes')
}finally{await browser.close()}

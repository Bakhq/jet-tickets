import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4179'
const uid='10000000-0000-4000-8000-000000000001',eid='10000000-0000-4000-8000-000000000003'
const event={id:eid,slug:'audience-test',title:'Тестовая афиша',organizer_id:'10000000-0000-4000-8000-000000000004',category:'Концерт',event_date:new Date(Date.now()+20*86400000).toISOString().slice(0,10),event_time:'18:00',city:'Москва',venue:'Зал',status:'active',free_registration_enabled:false,age_rating:'12+',notes:[],gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',moderation_revision:2,ticket_tiers:[]}
const artist={slug:'test-artist',display_name:'Тестовый артист',description:'Описание',published:true}
let follows=[],reads=[],revision=2
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const errors=[]
async function setup(signed){
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
 const user={id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false}
 if(signed){const token=[{alg:'HS256',typ:'JWT'},{sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.signature';await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),{access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})}
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  const table=url.pathname.split('/').pop()
  if(table==='artists')return send(url.searchParams.has('slug')?artist:[artist])
  if(table==='artist_events')return send([{artist_slug:artist.slug,event_id:eid}])
  if(table==='events')return send(url.searchParams.has('slug')?{...event,moderation_revision:revision}:[{...event,moderation_revision:revision}])
  if(table==='artist_follows'){if(method==='POST'){follows.push({artist_slug:req.postDataJSON().artist_slug});return send(null,201)}if(method==='DELETE'){follows=[];return send(null)}return send(follows)}
  if(table==='event_notification_reads'){if(method==='POST'){reads.push(req.postDataJSON());return send(null,201)}return send(reads)}
  if(table==='profiles')return send([{id:uid,role:'buyer',is_admin:false}])
  if(table==='user')return send(user)
  if(table==='record_event_view')return send(null)
  assert.equal(method,'GET','Unexpected write: '+table)
  return send([])
 })
 return page
}
try{
 const guest=await setup(false);await guest.goto(host+'/artists/test-artist');await guest.getByRole('link',{name:'Войти и подписаться'}).waitFor()
 const page=await setup(true);await page.goto(host+'/artists/test-artist');await page.getByRole('button',{name:'Подписаться на артиста'}).click();await page.getByRole('button',{name:'Отписаться от артиста'}).waitFor();assert.equal(follows.length,1)
 await page.goto(host+'/account?section=notifications');await page.getByText('Непрочитанных: 1').waitFor();await page.getByRole('button',{name:'Отметить прочитанным'}).click();await page.getByText('Непрочитанных: 0').waitFor();assert.deepEqual(reads,[{event_id:eid,revision:2}]);revision=3
 await page.getByRole('button',{name:'Обновить'}).click();await page.getByText('Непрочитанных: 1').waitFor()
 await page.goto(host+'/account?section=recommendations');await page.getByText(event.title,{exact:true}).waitFor()
 await page.goto(host+'/account?section=follows');await page.getByRole('button',{name:'Отписаться',exact:true}).click();await page.getByText('Пока нет подписок',{exact:true}).first().waitFor();assert.equal(follows.length,0)
 await page.goto(host+'/account?section=notifications');await page.getByText('Пока нет уведомлений').waitFor()
 await guest.goto(host+'/events/audience-test?private=ignored');await guest.getByRole('heading',{name:event.title}).waitFor();await guest.getByRole('button',{name:'Поделиться',exact:true}).click();await guest.getByRole('button',{name:'Telegram'}).waitFor();await guest.getByRole('button',{name:'WhatsApp'}).waitFor();assert.equal(await guest.locator('link[rel=canonical]').getAttribute('href'),'https://jetona.ru/events/audience-test/')
 await guest.keyboard.press('Escape');await guest.getByRole('dialog').waitFor({state:'hidden'})
 await guest.goto(host+'/checkout');await guest.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor();assert.equal(await guest.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow')
 assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[])
 console.log('PASS guest, artist follow/unfollow, notification revision/read, recommendations, share menu, canonical/noindex, checkout, mobile')
}finally{await browser.close()}

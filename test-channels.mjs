import jsQR from 'jsqr'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4188'
const org='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',buyer='10000000-0000-4000-8000-000000000003'
const events=[{id:'10000000-0000-4000-8000-000000000011',slug:'concert',title:'Квартирник',city:'Москва',event_date:'2027-05-02',status:'active',views:12,favorites:3,registrations:2},{id:'10000000-0000-4000-8000-000000000012',slug:'evening',title:'Творческий вечер',city:'Санкт-Петербург',event_date:'2027-05-03',status:'rejected',moderation_note:'Уточните место',views:4,favorites:1,registrations:0},{id:'10000000-0000-4000-8000-000000000013',slug:'foreign',title:'Другая афиша',city:'Москва',event_date:'2027-06-03',status:'pending_review',views:6,favorites:0,registrations:0}]
const calls=[],writes=[],errors=[],views=[]
let fail=false
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
async function setup(uid,width=390){
 const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'})
 const user=uid?{id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false,factors:uid===admin?[{id:'10000000-0000-4000-8000-000000000099',factor_type:'totp',status:'verified'}]:[]}:null
 if(uid){const token=[{alg:'HS256',typ:'JWT'},{sub:uid,aal:uid===admin?'aal2':'aal1',exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.synthetic_signature';await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),{access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})}
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname.endsWith('/profiles'))return send([{id:uid,role:uid===buyer?'customer':'organizer',is_admin:uid===admin}])
  if(url.pathname.endsWith('/auth/v1/user'))return send(user)
  // AdminPro loads its read-only overview via POST. Keep mutations in writes.
  if(uid===admin && method==='POST' && url.pathname==='/rest/v1/rpc/admin_pro' && req.postDataJSON().op==='overview'){
    assert.deepEqual(req.postDataJSON(),{op:'overview',args:{}})
    return send({home:{},log:[],people:[]})
  }
  if(url.pathname.endsWith('/rpc/admin_platform_stats'))return send({top_events:[]})
  if(url.pathname.endsWith('/rpc/workspace_analytics')){
    const args=req.postDataJSON();calls.push({uid,...args});if(fail)return send({message:'Unavailable'},503)
    assert.equal(args.p_admin,uid===admin);const rows=uid===admin?events:events.slice(0,2)
    const start=new Date('2026-12-21T00:00:00Z');start.setUTCDate(start.getUTCDate()-args.p_days+1)
    return send({days:args.p_days,start:start.toISOString().slice(0,10),end:'2026-12-21',events:rows,channels:[{event_id:events[0].id,source:'telegram',views:6},{event_id:events[1].id,source:'vk',views:3}],daily:rows.map(e=>({event_id:e.id,day:'2026-12-21',views:e.views}))})
  }
  if(url.pathname.endsWith('/events'))return send([{...events[0],ticket_tiers:[],event_time:'19:30',venue:'Зал'}])
  if(url.pathname.endsWith('/rpc/record_channel_view')||url.pathname.endsWith('/rpc/record_event_view')){
    views.push(req.postDataJSON())
    return send(null)
  }
  if(method!=='GET')writes.push(url.pathname)
  return send([])
 })
 return page
}
try{
 const guest=await setup();await guest.goto(host+'/organizer/analytics');await guest.waitForURL('**/auth');assert.equal(calls.length,0)
 const customer=await setup(buyer);await customer.goto(host+'/organizer/analytics');await customer.waitForURL(host+'/');assert.equal(calls.length,0)
 const owner=await setup(org);await owner.goto(host+'/organizer/analytics');const section=owner.getByRole('region',{name:'Аналитика мероприятий'});await section.getByText('Квартирник',{exact:true}).waitFor();assert.equal(await section.getByText('Другая афиша',{exact:true}).count(),0)
 assert.equal(await section.locator('.workspace-metrics strong').allTextContents().then(x=>x.join(',')),'16,4,2')
 await section.getByRole('button',{name:'7 дней'}).click();await section.getByText('Квартирник',{exact:true}).waitFor();assert.equal(calls.at(-1).p_days,7);assert.equal(await section.locator('.workspace-bars>div').count(),7)
 await section.getByLabel('Мероприятие',{exact:true}).selectOption(events[0].id);assert.deepEqual(await section.locator('.workspace-metrics strong').allTextContents(),['12','3','2'])
 await section.getByText('6 · 50%',{exact:true}).first().waitFor()
 const source=section.getByLabel('Канал',{exact:true})
 for(const key of ['telegram','instagram','vk','whatsapp','partner','email','print']){
   await source.selectOption(key)
   assert.equal(await section.getByLabel('Ссылка на афишу').inputValue(),'https://jetona.ru/events/concert?utm_source='+key)
 }
 await section.getByText('Больше всего просмотров по меткам · Telegram · 6').waitFor()
 await section.getByText('Пост 4:5',{exact:true}).waitFor()
 const link='https://jetona.ru/events/concert?utm_source=print'
 assert.ok((await section.getByLabel('Текст публикации').inputValue()).includes(link))
 await section.getByText('Создать QR-код').click()
 async function decode(img){
  const pixels=await img.evaluate(async el=>{
   await el.decode()
   const c=document.createElement('canvas')
   c.width=el.naturalWidth;c.height=el.naturalHeight
   const ctx=c.getContext('2d')
   ctx.drawImage(el,0,0)
   return {w:c.width,h:c.height,raw:await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.readAsDataURL(new Blob([ctx.getImageData(0,0,c.width,c.height).data]))})}
  })
  return jsQR(new Uint8ClampedArray(Buffer.from(pixels.raw,"base64")),pixels.w,pixels.h)?.data
 }
 assert.equal(await decode(section.getByAltText('QR-код афиши')),link)
 await section.getByLabel('Сначала показать афишу').check()
 await section.getByText('Пост 4:5',{exact:true}).click()
 assert.equal(await decode(section.getByAltText(/Предпросмотр афиши/)),link)
 await source.selectOption('email')
 assert.equal(await section.getByAltText('QR-код афиши').count(),0)
 assert.ok((await section.getByLabel('Текст публикации').inputValue()).includes('utm_source=email'))
 assert.ok(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await section.getByLabel('Мероприятие',{exact:true}).selectOption(events[1].id)
 assert.equal(await source.count(),0)
 await section.getByText('3 · 75%',{exact:true}).waitFor()
 const tagged=guest.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/rpc/record_channel_view'))
 await guest.goto(host+'/events/concert?utm_source=telegram')
 await tagged
 await guest.reload()
 await guest.getByRole('heading',{name:'Квартирник'}).first().waitFor()
 const direct=await setup()
 const plain=direct.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/rpc/record_event_view'))
 await direct.goto(host+'/events/concert?utm_source=unknown')
 await plain
 assert.deepEqual(views,[{p_event_id:events[0].id,p_source:'telegram'},{p_event_id:events[0].id}])
 assert.deepEqual(errors,[])
 assert.deepEqual(writes,[])
 console.log('PASS channels, filters, link generation, mobile')
}finally{await browser.close()}

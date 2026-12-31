import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const host=process.env.TEST_SITE_URL || 'http://127.0.0.1:4200'
const authHost='https://jetuna-test.invalid'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})})
const userId='10000000-0000-4000-8000-000000000001'
const factorId='10000000-0000-4000-8000-000000000002'
const factor={id:factorId,factor_type:'totp',status:'verified',friendly_name:'Test factor',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'}
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
function session(admin,aal='aal1',factors=[]){
 const now=Math.floor(Date.now()/1000)
 const user={id:userId,aud:'authenticated',role:'authenticated',email:'synthetic@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z',is_anonymous:false,factors}
 const access_token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:userId,role:'authenticated',aud:'authenticated',aal,iat:now,exp:now+3600,amr:[{method:aal==='aal2'?'totp':'password',timestamp:now}]})+'.synthetic_signature'
 return {access_token,refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:now+3600,user,admin}
}
const events={title:'Тестовый концерт',event_date:'2099-05-02',event_time:'18:00',venue:'Тестовый зал',city:'Москва',gradient_from:'#0e2e2b',gradient_to:'#153e35',cover_image_url:null}
const makeOrder=(status,i)=>({id:'20000000-0000-4000-8000-00000000000'+i,order_number:'SYNTH-'+i,status,events,order_items:[{qty:1,tier_name:'Стандарт'}],buyer_name:'Тестовый пользователь',total:1500})
async function mockPage(admin,existing=false,failUser=false){
 const page=await browser.newPage({viewport:process.env.MOBILE_TEST==='1'?{width:320,height:760}:{width:1280,height:720},serviceWorkers:'block',acceptDownloads:true})
 let current=session(admin,'aal1',existing?[factor]:[]),enrollCount=0,adminCalls=0,priceCalls=0
 const priceTiers=[{id:'50000000-0000-4000-8000-000000000001',name:'Входной билет',price:1500,sold:0,capacity:40,archived:false,sort_order:0}]
 const pricingEvents=[
  {id:'20000000-0000-4000-8000-000000000010',title:'Тестовая опубликованная афиша',event_date:'2099-05-02',status:'active',free_registration_enabled:false,moderation_revision:0,ticket_tiers:priceTiers},
  {id:'20000000-0000-4000-8000-000000000011',title:'Тестовая заявка',event_date:'2099-05-02',status:'pending_review',free_registration_enabled:false,moderation_revision:0,ticket_tiers:[]},
  {id:'20000000-0000-4000-8000-000000000012',title:'Бесплатная тестовая афиша',event_date:'2099-05-02',status:'active',free_registration_enabled:true,moderation_revision:0,ticket_tiers:[]}
 ]
 const external=[],requests=[],errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),current)
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),method=r.request().method()
  if(u.origin===host){requests.push(u.pathname);return r.continue()}
  if(u.protocol==='data:'||u.protocol==='blob:')return r.continue()
  if(u.origin!==authHost){external.push(u.origin);return r.abort()}
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS,DELETE,PATCH','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(u.pathname==='/auth/v1/user')return failUser?send({message:'Mock auth unavailable'},503):send(current.user)
  if(u.pathname==='/auth/v1/factors'&&method==='POST'){
   enrollCount++;return send({id:factorId,type:'totp',totp:{qr_code:'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>',secret:'SYNTHETIC_AUDIT_ONLY',uri:'otpauth://totp/mock'}})
  }
  if(u.pathname.endsWith('/challenge'))return send({id:'synthetic-challenge',type:'totp',expires_at:Math.floor(Date.now()/1000)+60})
  if(u.pathname.endsWith('/verify')){
   const body=r.request().postDataJSON();if(body.code!=='123456')return send({code:'mfa_verification_failed',message:'Mock invalid code'},400)
   current=session(admin,'aal2',[factor]);return send(current)
  }
  if(u.pathname==='/rest/v1/profiles'){
   const profile={id:userId,role:'buyer',is_admin:admin,email:'synthetic@example.invalid',full_name:'Тестовый пользователь'}
   return send(r.request().headers().accept?.includes('vnd.pgrst.object')?profile:[profile])
  }
  if(u.pathname==='/rest/v1/orders')return send(admin?[]:[makeOrder('paid',1),makeOrder('refunded',2),makeOrder('pending',3)])
  if(u.pathname==='/rest/v1/events'&&u.searchParams.get('select')?.includes('ticket_tiers(id,name,price,sold,capacity,sort_order,archived)')) return send(pricingEvents)
  if(u.pathname==='/rest/v1/rpc/ticket_inventory'){
   const {op,args}=r.request().postDataJSON()
   if(op==='list')return send(pricingEvents.find(e=>e.id===args.event).ticket_tiers.map(t=>({capacity:0,archived:false,...t})))
   if(op==='create'&&args.name==='VIP'&&args.capacity==='20'&&args.price==='2500'&&args.event===pricingEvents[0].id){
    pricingEvents[0].ticket_tiers.push({id:'tier-test',name:args.name,capacity:20,price:2500,sold:0,sort_order:1})
    pricingEvents[0].moderation_revision++
    return send({saved:true})
   }
   if(['archive','restore'].includes(op)&&args.id==='tier-test'){
    pricingEvents[0].ticket_tiers[1].archived=op==='archive'
    pricingEvents[0].moderation_revision++
    return send({saved:true})
   }
   return send({code:'22023'},400)
  }
  if(u.pathname==='/rest/v1/rpc/admin_pro'){
   const {op,args}=r.request().postDataJSON()
   if(op==='overview')return send({people:[{id:userId,admin:true,name:'Тест'}],home:{revision:0,intro:'',featured:null},log:[]})
   if(op==='tier'&&args.name==='VIP'&&args.capacity==='20'&&args.price==='2500'&&args.event===pricingEvents[0].id){
    pricingEvents[0].ticket_tiers.push({id:'tier-test',name:args.name,capacity:20,price:2500,sold:0,sort_order:1})
    pricingEvents[0].moderation_revision++
    return send({saved:true})
   }
   return send({code:'22023'},400)
  }
  if(u.pathname==='/rest/v1/rpc/admin_set_ticket_price'){
   priceCalls++
   const payload=r.request().postDataJSON(), ev=pricingEvents.find(e=>e.id===payload.p_event_id)
   const tier=ev?.ticket_tiers.find(t=>t.id===payload.p_tier_id)
   if(!ev||payload.p_expected_revision!==ev.moderation_revision||payload.p_expected_price!==(tier?.price??null))return send({code:'40001',message:'Mock stale state'},409)
   if(tier)tier.price=payload.p_price
   else ev.ticket_tiers.push({id:'50000000-0000-4000-8000-000000000002',name:'Входной билет',price:payload.p_price,sold:0,sort_order:0})
   ev.moderation_revision++
   return send({id:ev.ticket_tiers[0].id,price:payload.p_price,revision:ev.moderation_revision})
  }
  if(u.pathname==='/rest/v1/rpc/audience_feedback')return send([])
  if(u.pathname==='/rest/v1/rpc/concert_transfer_step')return send({enabled:false,rows:[]})
  if(u.pathname.startsWith('/rest/v1/rpc/')){
   if(u.pathname.includes('admin')||u.pathname.includes('workspace'))adminCalls++
   return send(u.pathname.includes('analytics')?{days:30,events:[],daily:[]}:{active_events:0,pending_events:0,artists:0,pending_organizers:0,favorites:0,registrations:0,views_30d:0,top_events:[]})
  }
  return send([])
 })
 return {page,external,requests,errors,counts:()=>({enrollCount,adminCalls,priceCalls})}
}
try{
 const a=await mockPage(true)
 const checkWidth=async(page,label)=>{if(process.env.MOBILE_TEST==='1'){const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>[e.tagName,e.className?.baseVal||String(e.className),Math.round(e.getBoundingClientRect().right)])}));assert.ok(overflow.scroll<=overflow.width,'no horizontal overflow: '+label+' '+JSON.stringify(overflow))}}
 await a.page.goto(host+'/admin')
 await a.page.getByRole('heading',{name:'Двухфакторная аутентификация'}).waitFor()
 await checkWidth(a.page,'MFA')
 await a.page.getByRole('button',{name:'Подключить аутентификатор'}).click()
 await a.page.getByRole('img',{name:'QR-код настройки второго фактора'}).waitFor()
 assert.equal(a.counts().enrollCount,1);assert.equal(a.counts().adminCalls,0)
 await a.page.getByLabel('Одноразовый код').fill('000000')
 await a.page.getByRole('button',{name:'Подтвердить код'}).click()
 await a.page.getByText('Код не принят.',{exact:false}).waitFor()
 assert.equal(a.counts().adminCalls,0)
 await a.page.getByLabel('Одноразовый код').fill('123456')
 await a.page.getByRole('button',{name:'Подтвердить код'}).click()
 await a.page.getByRole('heading',{name:'Управление Jetūna'}).waitFor()
 await checkWidth(a.page,'admin dashboard')
 await a.page.getByLabel('Только без обложки').check()
 await a.page.getByRole('button',{name:'Сбросить фильтры',exact:true}).first().click()
 assert.equal(await a.page.getByLabel('Только без обложки').isChecked(),false)
 const prices=a.page.locator('#ticket-prices')
 await prices.getByRole('heading',{name:'Цены билетов'}).waitFor()
 const priceInput=prices.getByLabel('Цена билета, ₽')
 assert.equal(await priceInput.inputValue(),'1500')
 await priceInput.fill('0')
 assert.equal(await prices.getByRole('button',{name:'Сохранить цену'}).isDisabled(),true)
 await priceInput.fill('1800')
 await prices.getByRole('button',{name:'Сохранить цену'}).click()
 await prices.getByText('Цена билета сохранена.',{exact:false}).waitFor()
 assert.equal(await priceInput.inputValue(),'1800')
 await prices.getByLabel('Мероприятие для назначения цены').selectOption('20000000-0000-4000-8000-000000000011')
 await prices.getByLabel('Цена билета, ₽').fill('1500')
 await prices.getByRole('button',{name:'Назначить цену',exact:true}).click()
 await prices.getByText('Цена билета сохранена.',{exact:false}).waitFor()
 assert.equal(await priceInput.inputValue(),'1500')
 assert.equal(a.counts().priceCalls,2)
 await prices.getByLabel('Мероприятие для назначения цены').selectOption('20000000-0000-4000-8000-000000000012')
 await prices.getByText('Бесплатное участие.',{exact:false}).waitFor()
 assert.equal(await priceInput.count(),0)
 const pro=a.page.getByRole('region',{name:'Администрирование'})
 await pro.getByRole('button',{name:'Пользователи'}).click()
 await pro.getByText('Тест',{exact:true}).waitFor()
 await pro.getByRole('button',{name:'Главная',exact:true}).click()
 await pro.getByLabel('Текст под заголовком').waitFor()
 await pro.getByRole('button',{name:'Тарифы и места'}).click()
 await pro.getByLabel('Название тарифа').fill('VIP')
 await checkWidth(a.page,'ticket tariff editor')
 await pro.getByLabel('Цена, ₽',{exact:true}).fill('2500')
 await pro.getByLabel('Мест',{exact:true}).fill('20')
 a.page.once('dialog',dialog=>dialog.accept())
 await pro.getByRole('button',{name:'Добавить тариф'}).click()
 await pro.getByText('VIP',{exact:true}).waitFor()
 a.page.once('dialog',dialog=>dialog.accept())
 await pro.getByRole('button',{name:'В архив',exact:true}).last().click()
 await pro.getByRole('button',{name:'Архив · 1'}).click()
 a.page.once('dialog',dialog=>dialog.accept())
 await pro.getByRole('button',{name:'Восстановить'}).click()
 await pro.getByRole('button',{name:'Тарифы · 2'}).waitFor()
 assert.equal(await a.page.getByText('SYNTHETIC_AUDIT_ONLY').count(),0)
 assert.deepEqual(a.external,[]);assert.deepEqual(a.errors,[])
 await a.page.close()
 const b=await mockPage(true,true)
 await b.page.goto(host+'/admin/moderation')
 await b.page.getByLabel('Одноразовый код').waitFor()
 assert.equal(b.counts().enrollCount,0);assert.equal(b.counts().adminCalls,0)
 await b.page.close()
 const c=await mockPage(true,false,true)
 await c.page.goto(host+'/admin')
 await c.page.getByText('Не удалось проверить второй фактор.',{exact:false}).waitFor()
 assert.equal(c.counts().adminCalls,0)
 await c.page.close()
 const d=await mockPage(false)
 await d.page.goto(host+'/account?section=tickets')
 await d.page.getByRole('button',{name:'Скачать PDF'}).waitFor()
 await checkWidth(d.page,'buyer account')
 assert.equal(await d.page.getByRole('button',{name:'Скачать PDF'}).count(),1)
 assert.equal(await d.page.getByRole('button',{name:'QR-код',exact:true}).count(),1)
 await d.page.getByRole('button',{name:'QR-код',exact:true}).click()
 const qr=d.page.getByRole('img',{name:'QR-код билета'})
 await qr.waitFor()
 assert.match(await qr.getAttribute('src'),/^data:image\/gif;base64,/)
 await d.page.getByRole('button',{name:'Закрыть',exact:true}).click()
 const downloading=d.page.waitForEvent('download',{timeout:30000})
 await d.page.getByRole('button',{name:'Скачать PDF'}).click()
 const download=await downloading
 const pdf=await readFile(await download.path())
 assert.equal(pdf.subarray(0,4).toString(),'%PDF')
 assert.ok(pdf.length>15000,'PDF with embedded fonts')
 const raw=pdf.toString('latin1')
 assert.ok(raw.includes('/FontFile2')&&raw.includes('/ToUnicode'),'Unicode TrueType fonts embedded')
 assert.ok(raw.includes('/Subtype /Image'),'QR embedded in PDF')
 assert.ok(d.requests.includes('/fonts/PT_Sans-Web-Regular.ttf')&&d.requests.includes('/fonts/PT_Sans-Web-Bold.ttf'))
 assert.deepEqual(d.external,[]);assert.deepEqual(d.errors,[])
 const panel=d.page.locator('section[aria-label="События и баллы"]')
 const selectSection=label=>d.page.locator('.jet-account-nav button').filter({hasText:label}).first().click()
 for(const label of ['Избранное','Мои билеты','Подписки']){
  await selectSection('Уведомления')
  await panel.first().waitFor({timeout:5000})
  assert.equal(await panel.count(),1,'only one notification center')
  await selectSection(label)
  await panel.first().waitFor({state:'detached',timeout:5000})
  assert.equal(await panel.count(),0,'notifications removed on switch to '+label)
 }
 console.log('PASS repeated notification navigation without reload')
 await d.page.close()
 console.log('PASS browser MFA enrollment, incorrect OTP rejection, AAL2 access, fail-closed auth, PDF and local Cyrillic fonts')
}finally{await browser.close()}

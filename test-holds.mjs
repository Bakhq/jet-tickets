import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4188'
const org='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',buyer='10000000-0000-4000-8000-000000000003'
const calls=[],writes=[],errors=[]
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
let loyalty=false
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
  if(url.pathname.endsWith('/events'))return send([event])
  if(url.pathname.endsWith('/rpc/my_sale_alerts'))return send([])
  if(url.pathname.endsWith('/rpc/my_ticket_holds'))return send(cancelled?[]:[{hold_id:"test-id",event_id:event.id,title:event.title,qty:2,subtotal:4000,server_time:new Date().toISOString(),expires:new Date(Date.now()+accountDuration).toISOString()}])
  if(url.pathname.endsWith('/rpc/admin_safety')){
   assert.deepEqual(req.postDataJSON(),{op:'report',args:{event:event.id,category:'details',body:'Неверное время'}})
   return send({saved:true})
  }
  if(url.pathname.endsWith('/rpc/loyalty')){
   assert.deepEqual(req.postDataJSON(),{op:'apply',args:{event:event.id,hold:'test-id'}})
   loyalty=true
   return send({applied:true})
  }
  if(url.pathname.endsWith('/rpc/ticket_hold')){
   const {event_arg,op,args}=req.postDataJSON()
   assert.equal(event_arg,event.id);assert.equal(uid,buyer)
   calls.push(op)
   if(op==='promo'){
    loyalty=false
    if(args.code&&args.code!=='JET10')return send({state:'invalid_code'})
    return send({state:'held',id:'test-id',units,promo:args.code,discount:args.code?400:0,expires:new Date(Date.now()+duration).toISOString(),server_time:new Date().toISOString()})
   }
   if(op==='hold'){
    if(conflict){conflict=false;return send({state:'unavailable'})}
    units=args.units
   }
   if(op==='cancel'){cancelled=true;assert.equal(args.id,'test-id');units=[]}
   return send({promo:loyalty?'Карта 5%':null,discount:loyalty?200:0,state:units.length?'held':'ready',id:'test-id',units,
    expires:new Date(Date.now()+duration).toISOString(),server_time:new Date().toISOString(),
    inventory:[{tier:admin,remaining:2,taken:['1-1']}]})
  }
  if(method!=='GET'&&method!=='HEAD'&&!url.pathname.endsWith('/rpc/record_event_view'))writes.push(url.pathname)
  return send([])
 })
 page.setDefaultTimeout(18000)
 return page
}
const event={id:'10000000-0000-4000-8000-000000000011',slug:'test',title:'Тестовый концерт',city:'Москва',venue:'Зал',event_date:'2035-10-10',event_time:'19:30',status:'active',organizer_id:org,free_registration_enabled:false,ticket_tiers:[{id:admin,name:'Вход',price:2000,capacity:40,sold:0}]}
event.holds_enabled=true
let cancelled=false,accountDuration=3000
let conflict=true,units=[],duration=600000
try{
 const account=await setup(buyer,320)
 await account.goto(host+'/account?section=tickets')
 const link=account.getByRole('link',{name:'Открыть бронь'})
 await link.waitFor()
 assert.equal(await link.getAttribute('href'),'/events/'+event.id)
 await account.getByText('Билетов — 2',{exact:false}).waitFor()
 await link.waitFor({state:'detached',timeout:6000})
 accountDuration=600000
 await account.reload()
 const action=name=>account.getByRole('button',{name,exact:true}).click()
 await action('Отменить бронь')
 await action('Оставить бронь')
 assert.equal(cancelled,false)
 await action('Отменить бронь')
 await action('Да, отменить')
 await account.getByText('Бронь отменена.').waitFor()
 await link.waitFor({state:'detached'})
 assert.equal(cancelled,true)
 calls.length=0
 await account.close()
 const path=host+'/events/test'
 const guest=await setup(null,320)
 await guest.goto(path)
 await guest.getByText('Войти для бронирования').click()
 await guest.waitForURL(host+'/auth')
 const page=await setup(buyer)
 await page.goto(path)
 const button=name=>page.getByRole('button',{name,exact:true})
 const qty=page.getByLabel('Вход',{exact:true})
 await page.getByText('Пожаловаться на афишу').click()
 await page.getByLabel('Описание проблемы').fill('Неверное время')
 await button('Отправить жалобу').click()
 await page.getByText('Жалоба передана модераторам.').waitFor()
 await qty.selectOption('2')
 await button('Забронировать').click()
 await page.getByText(/Места недоступны/).waitFor()
 await button('Забронировать').click()
 await page.getByRole('timer').filter({hasText:'Осталось'}).waitFor()
 assert.equal(units.length,2)
 const code=page.getByLabel('Промокод',{exact:true})
 await button('Скидка по карте').click()
 await page.getByText(/Итого · 3.800/).waitFor()
 await button('Убрать скидку').click()
 await code.fill('BAD')
 await button('Применить').click()
 await page.getByText('Промокод недействителен.').waitFor()
 await code.fill('JET10')
 await button('Применить').click()
 await page.getByText(/Итого · 3.600/).waitFor()
 await button('Убрать скидку').click()
 await page.getByText(/Итого · 4.000/).waitFor()
 await page.reload()
 await button('Отменить бронь').click()
 await qty.waitFor()
 assert.equal(units.length,0)
 event.seat_columns=8
 await page.reload()
 const seat=i=>page.getByRole('button',{name:new RegExp('Ряд 1 · место '+i+' ·')})
 await seat(1).waitFor()
 assert.ok(await seat(1).isDisabled())
 await seat(2).click()
 await seat(3).click()
 assert.ok(await seat(4).isDisabled())
 duration=1800
 await button('Забронировать').click()
 await page.getByRole('timer').filter({hasText:'Осталось'}).waitFor()
 assert.deepEqual(units.map(u=>u.pos),[2,3])
 units=[]
 await seat(2).waitFor()
 await page.getByLabel('Переключить на тоҷикӣ').click()
 await button('Банд кардан').waitFor()
 assert.deepEqual(writes,[])
 assert.deepEqual(errors,[])
 console.log('PASS auth, conflict, tier limits, reload, cancellation, blocked seat, expiry, TJ')
}finally{await browser.close()}

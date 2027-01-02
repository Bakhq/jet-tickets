import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4188'
const org='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',buyer='10000000-0000-4000-8000-000000000003'
const calls=[],writes=[],errors=[]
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
  if(url.pathname.endsWith('/events'))return send([event])
  if(url.pathname.endsWith('/rpc/event_plan')){
    assert.deepEqual(req.postDataJSON(),{target:event.id})
    return send({mine:null,total:0,company:0})
  }
  if(url.pathname.endsWith('/rpc/my_sale_alerts'))return send(subscribed?[{...event,day:event.event_date,state}]:[])
  if(url.pathname.endsWith('/rpc/set_sale_alert')){
    const args=req.postDataJSON()
    assert.equal(args.event_arg,event.id)
    subscribed=args.enabled_arg
    calls.push(subscribed)
    return send(subscribed)
  }
  if(method!=='GET'&&method!=='HEAD'&&!url.pathname.endsWith('/rpc/record_event_view'))writes.push(url.pathname)
  return send([])
 })
 page.setDefaultTimeout(18000)
 return page
}
const event={id:'10000000-0000-4000-8000-000000000011',slug:'test',title:'Тестовый концерт',city:'Москва',venue:'Зал',event_date:'2035-10-10',event_time:'19:30',status:'active',organizer_id:org,free_registration_enabled:false,ticket_tiers:[{id:admin,name:'Вход',price:2000,capacity:40,sold:0}]}
let subscribed=false,state='waiting'
try{
 const path=host+'/events/test'
 const guest=await setup(null,320)
 await guest.goto(path)
 await guest.getByText('Войти, чтобы узнать о начале продаж').click()
 await guest.waitForURL(host+'/auth')
 const page=await setup(buyer)
 await page.goto(path)
 await page.getByText('Сообщить о начале продаж').click()
 await page.getByText('Ожидаем начала продаж').waitFor()
 await page.reload()
 await page.getByText('Мои уведомления',{exact:false}).first().click()
 await page.waitForURL(host+'/account?section=notifications')
 await page.getByText('Ожидаем начала продаж').waitFor()
 state='open'
 await page.getByText('Обновить список',{exact:true}).click()
 await page.getByText('Продажи открыты',{exact:true}).waitFor()
 await page.getByText('Отписаться',{exact:true}).click()
 await page.getByText('Вы пока не выбрали ни одной афиши.').waitFor()
 await page.goto(path)
 await page.getByLabel('Переключить на тоҷикӣ').click()
 await page.getByText('Аз оғози фурӯш хабар диҳед').waitFor()
 assert.deepEqual(calls,[true,false])
 assert.deepEqual(errors,[])
 assert.deepEqual(writes,[])
 console.log('PASS guest, subscribe, reload, account, opening, cancel, TJ')
}finally{await browser.close()}


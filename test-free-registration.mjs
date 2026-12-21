import { chromium } from 'playwright'
const browser = await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const host = process.env.TEST_SITE_URL || 'http://127.0.0.1:4179'
const page = await browser.newPage({viewport:{width:390,height:844}})
const uid='10000000-0000-4000-8000-000000000001', owner='10000000-0000-4000-8000-000000000002', id='10000000-0000-4000-8000-000000000003'
const future=new Date(Date.now()+86400000*20).toISOString().slice(0,10)
const event={id,slug:'rsvp-test',organizer_id:owner,title:'Вечер культуры',category:'Культурный вечер',event_date:future,event_time:'19:00',city:'Москва',venue:'Тестовый зал',status:'active',free_registration_enabled:true,age_rating:'12+',notes:[],gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[]}
const user={id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false}
const token=[{alg:'HS256',typ:'JWT'},{sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.signature'
const session={access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user}
await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),session)
let registered=false, failWrite=false
const writes=[],errors=[]
page.on('pageerror',e=>errors.push(String(e)))
await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/rpc/record_event_view')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/events')return send(req.headers().accept?.includes('vnd.pgrst.object')?event:[event])
  if(url.pathname==='/rest/v1/profiles')return send([{id:uid,role:'buyer'}])
  if(url.pathname==='/auth/v1/user')return send(user)
  if(url.pathname==='/rest/v1/event_registrations'){
    if(method==='POST'||method==='DELETE'){
      writes.push({method,path:url.pathname,body:req.postDataJSON?.()||null,search:url.search})
      if(failWrite)return send({code:'42501',message:'Not allowed'},403)
      registered=method==='POST'
      return r.fulfill({status:204,headers})
    }
    return send(registered?[{event_id:id,created_at:new Date().toISOString(),events:event}]:[])
  }
  if(method!=='GET'&&method!=='HEAD')writes.push({method,path:url.pathname})
  return send([])
})
const check=(condition,label)=>{if(!condition)throw Error(label);console.log('PASS',label)}
try {
  await page.goto(host+'/events/rsvp-test')
  const register=page.getByRole('button',{name:'Зарегистрироваться бесплатно'})
  await register.waitFor()
  check(await page.evaluate(()=>document.body.scrollWidth===innerWidth),'Mobile event detail fits viewport')
  await page.screenshot({path:'/tmp/jetuna-v52-event-mobile.png',fullPage:true})
  failWrite=true
  await register.click()
  await page.getByRole('alert').waitFor()
  check(!registered,'Rejected registration never displays success')
  failWrite=false
  await page.getByRole('button',{name:'Проверить статус'}).click()
  await register.click()
  await page.getByRole('heading',{name:'Вы зарегистрированы'}).waitFor()
  check(registered && writes.filter(w=>w.method==='POST').every(w=>JSON.stringify(w.body)===JSON.stringify({event_id:id})), 'Registration writes only event ID; no buyer or payment data')
  await page.reload()
  await page.getByRole('heading',{name:'Вы зарегистрированы'}).waitFor()
  check(true,'Registration persisted after refresh')
  await page.getByRole('link',{name:/Мои регистрации/}).click()
  await page.getByRole('heading',{name:/Вечер культуры/}).waitFor()
  check(true,'Registration displayed in account')
  await page.getByRole('button',{name:'Отменить регистрацию'}).click()
  await page.getByText('У вас пока нет регистраций').waitFor()
  check(!registered && writes.some(w=>w.method==='DELETE'&&w.search.includes('user_id')), 'Account cancellation targets own registration')
  await page.goto(host+'/events/rsvp-test')
  await register.waitFor()
  check(writes.every(w=>w.path==='/rest/v1/event_registrations'), 'No writes to orders, tickets, or payments')
  check(errors.length===0,'No runtime errors')
} finally { await browser.close() }

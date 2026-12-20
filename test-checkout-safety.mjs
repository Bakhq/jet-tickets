// Local frontend test only: all API responses are intercepted; no real bookings or transfers.
import { chromium } from 'playwright'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4181'
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const page=await browser.newPage({viewport:{width:1366,height:900}})
const user={id:'00000000-0000-4000-8000-000000000010',email:'buyer@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{full_name:'Тест Покупатель'},created_at:new Date().toISOString()}
const orderId='00000000-0000-4000-8000-000000000011'
const eventId='00000000-0000-4000-8000-000000000012'
const tierId='00000000-0000-4000-8000-000000000013'
const date=new Date();date.setDate(date.getDate()+20)
const event={id:eventId,slug:'checkout-safety',title:'Тестовое событие',category:'Концерт',event_date:date.toISOString().slice(0,10),event_time:'19:00',city:'Москва',venue:'Тестовый зал',address:'Тест',age_rating:'12+',description:'Тестовый сценарий',notes:[],status:'active',gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[{id:tierId,name:'Стандартный',price:1200,capacity:40,sold:0,sort_order:0}]}
const writes=[],errs=[]
let order=null
const body=(r)=>r.request().postDataJSON()
const check=(condition,label)=>{if(!condition)throw Error(label);console.log('PASS',label)}
page.on('pageerror',e=>errs.push(String(e)))
await page.route('**/*',async r=>{
 const req=r.request(),url=new URL(req.url()),method=req.method()
 if(url.origin===host||url.protocol==='data:')return r.continue()
 if(url.hostname!=='jetuna-test.invalid')return r.abort()
 const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
 const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
 if(method==='OPTIONS')return r.fulfill({status:204,headers})
 if(url.pathname==='/auth/v1/token'&&method==='POST'){
  const now=Math.floor(Date.now()/1000),jwt=[{alg:'HS256',typ:'JWT'},{sub:user.id,role:'authenticated',exp:now+3600,iat:now}].map(o=>Buffer.from(JSON.stringify(o)).toString('base64url')).join('.')+'.test'
  return send({access_token:jwt,token_type:'bearer',expires_in:3600,expires_at:now+3600,refresh_token:'local-fixture',user})
 }
 if(url.pathname==='/auth/v1/user')return send(user)
 if(url.pathname==='/rest/v1/events')return send(req.headers().accept?.includes('vnd.pgrst.object')?event:[event])
 if(url.pathname==='/rest/v1/profiles')return send({id:user.id,role:'buyer',full_name:'Тест Покупатель',email:user.email,is_admin:false})
 if(url.pathname==='/rest/v1/orders'&&method==='POST'){
   order=body(r);writes.push({path:url.pathname,body:order});return send({...order,id:orderId,order_number:'TEST-101'},201)
 }
 if(url.pathname==='/rest/v1/order_items'&&method==='POST'){writes.push({path:url.pathname,body:body(r)});return send([],201)}
 if(url.pathname==='/rest/v1/orders'&&method==='GET')return send(order?[{...order,id:orderId,order_number:'TEST-101',created_at:new Date().toISOString(),events:event,order_items:[{tier_name:'Стандартный',qty:1}]}]:[])
 if(method!=='GET'){writes.push({path:url.pathname,body:body(r)});return send({error:'Unexpected write'},400)}
 return send([])
})
try{
 await page.goto(host+'/events/'+event.slug)
 await page.getByRole('heading',{name:event.title,exact:true}).waitFor()
 await page.getByRole('button',{name:'Перейти к оформлению'}).click()
 await page.getByText('Ваш заказ',{exact:true}).waitFor()
 check(await page.getByRole('link',{name:'Войти для оформления'}).isVisible(),'Guest must sign in to keep order in account')
 check(await page.getByText('Номер карты',{exact:true}).count()===0,'No card number fields or simulated card flow')
 check(writes.length===0,'Guest checkout creates no order')
 await page.getByRole('link',{name:'Войти для оформления'}).click()
 await page.getByLabel('Email',{exact:true}).fill(user.email)
 await page.getByLabel('Пароль',{exact:true}).fill('mock-password-only')
 await page.getByRole('button',{name:'Войти',exact:true}).click()
 await page.getByText('Ваш заказ',{exact:true}).waitFor()
 check(page.url().endsWith('/checkout'),'Email login restores selected cart')
 await page.getByLabel('Имя',{exact:true}).fill('Тест')
 await page.getByLabel('Email',{exact:true}).fill(user.email)
 const orderButton=page.getByRole('button',{name:/Оформить заказ на/})
 check(await orderButton.isEnabled(),'Valid cart can be submitted by signed-in user')
 await orderButton.click()
 await page.getByText('Заказ оформлен — ждём оплату',{exact:true}).waitFor()
 check(writes.length===2&&writes[0].body.status==='pending','Order and items created with pending status only')
 check(writes.every(x=>!x.path.includes('/rpc/')),'No payment-confirming RPC is called')
 check(await page.getByText('Билет для входа',{exact:true}).count()===0,'Pending order cannot render entry ticket')
 await page.getByRole('link',{name:'Перейти в личный кабинет'}).click()
 await page.getByText('Билет откроется после подтверждения оплаты',{exact:true}).waitFor()
 check(await page.getByRole('button',{name:'Скачать PDF',exact:true}).count()===0,'Pending account order cannot download entry ticket')
 check(errs.length===0,'No browser runtime errors')
}finally{await browser.close()}

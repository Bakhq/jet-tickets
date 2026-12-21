import { chromium } from 'playwright'
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4179'
const page=await browser.newPage({viewport:{width:1440,height:960}})
const date=new Date();date.setDate(date.getDate()+20);const eventDate=date.toISOString().slice(0,10)
const uuid='00000000-0000-4000-8000-000000000001'
const rows=[
 {id:uuid,slug:'test-music',title:'Тестовый музыкальный вечер',category:'Концерт',event_date:eventDate,event_time:'19:00',city:'Москва',venue:'Тестовый зал',address:'Тестовый адрес',age_rating:'12+',description:'Только тестовая запись',notes:[],status:'active',free_registration_enabled:true,gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[{id:'00000000-0000-4000-8000-000000000002',name:'Стандартный',price:1200,capacity:40,sold:0,sort_order:0}]},
 {id:'00000000-0000-4000-8000-000000000003',slug:'test-sport',title:'Тестовый спортивный турнир',category:'Спорт',event_date:eventDate,event_time:'19:00',city:'Санкт-Петербург',venue:'Тестовый зал',address:'Тестовый адрес',age_rating:'12+',description:'Только тестовая запись',notes:[],status:'active',gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[{id:'00000000-0000-4000-8000-000000000004',name:'Стандартный',price:600,capacity:40,sold:0,sort_order:0}]}
]
const errs=[],writes=[]
page.on('pageerror',e=>errs.push(String(e)))
await page.route('**/*',async r=>{
 const req=r.request(),url=new URL(req.url())
 if(url.origin===host||url.protocol==='data:')return r.continue()
 if(url.hostname==='jetuna-test.invalid'){
  if(req.method()!=='GET'&&req.method()!=='OPTIONS'&&url.pathname!=='/rest/v1/rpc/record_event_view')writes.push(req.method()+' '+url.pathname)
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/rpc/record_event_view')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/events'){
   const slug=url.searchParams.get('slug'),id=url.searchParams.get('id')
   const filtered=rows.filter(e=>(!slug||slug==='eq.'+e.slug)&&(!id||id==='eq.'+e.id))
   const data=req.headers().accept?.includes('vnd.pgrst.object')?filtered[0]:filtered
   return r.fulfill({status:200,headers,body:JSON.stringify(data)})
  }
  return r.fulfill({status:200,headers,body:'[]'})
 }
 // Skip third-party CDN/network; only public read-only stubbing is used.
 return r.abort()
})
const check=(condition,label)=>{if(!condition)throw Error(label);console.log('PASS',label)}
try{
 await page.goto(host)
 await page.locator('.editorial-event').first().waitFor()
 check(await page.locator('.editorial-event').count()===2,'New homepage reads live-shaped catalog, no demo events')
 await page.getByLabel('Город',{exact:true}).selectOption('Санкт-Петербург')
 await page.getByRole('button',{name:'Найти события'}).click()
 await page.getByRole('heading',{name:'Афиша событий'}).waitFor()
 await page.locator('.editorial-event').first().waitFor()
 check(await page.locator('.editorial-event').count()===1,'City filter works')
 check(await page.locator('.editorial-event').getByText('600 ₽',{exact:true}).isVisible(),'Paid event card shows informational price')
 await page.getByRole('link',{name:/Тестовый спортивный турнир/}).click()
 await page.getByRole('heading',{name:'Тестовый спортивный турнир'}).waitFor()
 await page.getByRole('heading',{name:'Регистрация закрыта'}).waitFor()
 check(await page.getByText('Стоимость билета:',{exact:false}).isVisible(),'Detail displays informational price')
 check(await page.getByRole('button',{name:/Купить|оформление|Оплатить/}).count()===0,'Paid event has no purchase CTA')
 await page.goto(host+'/catalog?free=1')
 await page.locator('.editorial-event').first().waitFor()
 check(await page.locator('.editorial-event').count()===1,'Free filter only returns organizer opt-in events')
 await page.getByRole('link',{name:/Тестовый музыкальный вечер/}).click()
 await page.getByRole('link',{name:'Войти и зарегистрироваться'}).waitFor()
 await page.getByRole('link',{name:'Войти и зарегистрироваться'}).click()
 await page.waitForURL('**/auth')
 check(page.url().endsWith('/auth'),'Guests must authenticate before free registration')
 await page.goto(host+'/checkout')
 await page.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor()
 await page.goto(host+'/checkout/confirmation')
 await page.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor()
 check(true,'Both legacy checkout routes blocked')
 await page.goto(host+'/refund')
 await page.getByRole('heading',{name:'Возврат билета'}).waitFor()
 check(await page.getByText('Возврат билета',{exact:false}).count()>0,'Refund page still reachable')
 await page.goto(host+'/terms')
 await page.getByRole('heading',{name:'Условия использования'}).waitFor()
 check(await page.getByText('Условия использования',{exact:false}).count()>0,'Legal terms route remains reachable')
 await page.goto(host+'/admin')
 await page.waitForURL('**/auth')
 check(page.url().includes('/auth'),'Existing admin route redirects unauthenticated user')
 await page.setViewportSize({width:390,height:844})
 await page.goto(host)
 await page.locator('.editorial-event').first().waitFor()
 check(await page.evaluate(()=>document.body.scrollWidth===innerWidth),'Mobile home without horizontal overflow')
 check(writes.length===0,'No payment or database write attempted')
 check(errs.length===0,'No browser runtime errors')
}finally{await browser.close()}

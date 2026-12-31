import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4200'
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const event={id:'10000000-0000-4000-8000-000000000003',slug:'bakhrom-kodir-2027',title:'Бахром Кодир — Квартирник',category:'Концерт',event_date:'2027-05-02',event_time:'18:00',city:'Москва',venue:'Большой Овчинниковский переулок, 24с4',status:'active',cover_image_url:'/images/bakhrom-kodir-2027.webp',age_rating:'12+',notes:['Стоимость билета — 1 500 ₽.', 'Начало в 18:00.'],gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[{id:'10000000-0000-4000-8000-000000000004',name:'Стандартный',price:2000,capacity:40,sold:0,sort_order:0}]}
let rows=[event]
try {
 for(const [w,h,reduced] of [[1440,1000,'no-preference'],[390,844,'no-preference'],[320,760,'reduce']]){
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:reduced,serviceWorkers:'block'});const errors=[],writes=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===host||u.protocol==='data:')return r.continue();if(u.hostname!=='jetuna-test.invalid')return r.abort();const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});if(r.request().method()!=='GET'&&u.pathname!=='/rest/v1/rpc/record_event_view')writes.push(r.request().method()+u.pathname);if(u.pathname==='/rest/v1/rpc/record_event_view')return r.fulfill({status:204,headers});let result=[];if(u.pathname.endsWith('/events')){const slug=u.searchParams.get('slug');result=rows.filter(x=>!slug||slug==='eq.'+x.slug);if(r.request().headers().accept?.includes('vnd.pgrst.object'))result=result[0]}return r.fulfill({status:200,headers,body:JSON.stringify(result??null)})})
  const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+w)
  rows=[event];await page.goto(host);await page.locator('.premium-featured-event').waitFor();await noOverflow()
  assert.equal(await page.locator('.premium-featured-event').count(),1)
  assert.equal(await page.locator('header .jet-wordmark').getAttribute('aria-label'),'Jetūna')
  assert.equal(await page.locator('.premium-category-grid a').count(),1)
  assert.equal(await page.locator('.premium-featured-event img').evaluate(e=>getComputedStyle(e).objectFit),'contain')
  const animation=await page.locator('.hero-copy').evaluate(e=>getComputedStyle(e).animationName)
  assert.equal(animation,reduced==='reduce'?'none':'jet-programme-in')
  if(w!==1440){await page.getByRole('button',{name:'Меню'}).click();await page.getByRole('navigation',{name:'Мобильная навигация'}).waitFor();await page.keyboard.press('Escape');assert.equal(await page.getByRole('navigation',{name:'Мобильная навигация'}).count(),0);assert.equal(await page.getByRole('button',{name:'Меню'}).evaluate(el=>document.activeElement===el),true)}
  if(w!==320){await page.locator('.premium-category-grid').scrollIntoViewIfNeeded();await page.waitForFunction(()=>[...document.querySelectorAll('.premium-category-grid img')].every(i=>i.complete&&i.naturalWidth>0));await page.evaluate(()=>Promise.all([...document.querySelectorAll('.premium-category-grid img')].map(i=>i.decode())));await page.locator('.premium-category-grid').screenshot({path:'/tmp/jet60-category-'+w+'.png'});await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(500);await page.screenshot({path:'/tmp/jet60-home-'+w+'.png',fullPage:true,animations:'disabled'})}
  await page.locator('.premium-featured-event').click();await page.getByRole('heading',{name:event.title}).waitFor();await noOverflow()
  assert.equal(await page.locator('.premium-detail-poster img').evaluate(e=>getComputedStyle(e).objectFit),'contain')
  await page.getByRole('heading',{name:'Билеты',exact:true}).waitFor()
  const detail = (await page.locator("body").innerText()).replace(/\s/g,"")
  assert.ok(detail.includes("2000₽") && !detail.includes("1500₽") && detail.includes("Началов18:00."))
  await page.getByRole('button',{name:'Поделиться'}).click();await page.getByRole('button',{name:'Скопировать ссылку'}).waitFor();await page.getByRole('button',{name:'Facebook'}).waitFor();await page.getByText('Текст для Instagram',{exact:true}).waitFor();await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'Скопировать ссылку'}).count(),0)
  if(w!==320)await page.screenshot({path:'/tmp/jet60-event-'+w+'.png',fullPage:true,animations:'disabled'})
  await page.goto(host+'/catalog');await page.locator('.premium-featured-event').waitFor();await noOverflow()
  if(w===1440)await page.screenshot({path:'/tmp/jet60-catalog.png',fullPage:true,animations:'disabled'})
  await page.getByLabel('Поиск по названию').fill('нет такого события');await page.getByRole('heading',{name:'Нет подходящих событий'}).waitFor()
  await page.getByRole('button',{name:'Сбросить фильтры ×'}).click();await page.locator('.premium-featured-event').waitFor()
  if(w===1440){
   rows=[event,{...event,id:'10000000-0000-4000-8000-000000000007',slug:'test-second',title:'Тестовая афиша',cover_image_url:null}];await page.goto(host);await page.locator('.premium-count-1').waitFor();assert.equal(await page.locator('.editorial-event').count(),1);assert.equal(await page.locator('.premium-featured-event').count(),1)
   rows=[];await page.goto(host);await page.getByRole('heading',{name:'Скоро здесь появятся события'}).waitFor()
  }
  for(const checkout of ['/checkout','/checkout/confirmation']){await page.goto(host+checkout);await page.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor();assert.equal(await page.locator('img[src*=qr-payment]').count(),0)}
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);await page.close();console.log('PASS premium visual layout, filters, empty state (desktop), event poster, share panel, reduced motion, checkout at '+w)
 }
}finally{await browser.close()}

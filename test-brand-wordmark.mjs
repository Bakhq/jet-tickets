import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4197'
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const event={id:'10000000-0000-4000-8000-000000000003',slug:'bakhrom-kodir-2027',title:'Бахром Кодир — Квартирник',category:'Концерт',event_date:'2027-05-02',event_time:'18:00',city:'Москва',venue:'Большой Овчинниковский переулок, 24с4',status:'active',cover_image_url:'/images/bakhrom-kodir-2027.webp',age_rating:'12+',notes:[],gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[{id:'10000000-0000-4000-8000-000000000004',name:'Стандартный',price:1500,capacity:40,sold:0,sort_order:0}]}
try {
 for(const [w,h] of [[1440,1000],[390,844],[320,760]]){
  const page=await browser.newPage({viewport:{width:w,height:h},serviceWorkers:'block'});const errors=[],writes=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===host||u.protocol==='data:')return r.continue();if(u.hostname!=='jetuna-test.invalid')return r.abort();const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});if(r.request().method()!=='GET')writes.push(r.request().method());return r.fulfill({status:200,headers,body:JSON.stringify(u.pathname.endsWith('/events')?[event]:[])})})
  await page.goto(host);await page.locator('.editorial-event').first().waitFor();await page.locator('header .jet-wordmark').waitFor();
  assert.equal(await page.locator('header .jet-wordmark').getAttribute('aria-label'),'Jetūna')
  const outline=await page.locator('header .jet-wordmark').evaluate(svg=>({paths:svg.querySelectorAll('path').length,macron:svg.querySelectorAll('path')[3].getAttribute('d').includes('M202 29H230V23H202Z'),width:svg.getBoundingClientRect().width,height:svg.getBoundingClientRect().height}))
  assert.equal(outline.paths,6);assert.ok(outline.macron&&outline.width>30&&outline.height>14)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow')
  await page.locator('footer .jet-wordmark').first().waitFor()
  if(w!==320){await page.screenshot({path:'/tmp/jet-brand-'+w+'.png',fullPage:true});await page.locator('header a').first().screenshot({path:'/tmp/jet-brand-logo-'+w+'.png'})}
  await page.goto(host+'/checkout');await page.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor()
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);await page.close();console.log('PASS vector lockup, header/footer, viewport '+w+', checkout closed')
 }
} finally {await browser.close()}

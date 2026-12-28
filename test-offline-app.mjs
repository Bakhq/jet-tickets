import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4276'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']})
try{
 const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true})
 page.setDefaultTimeout(12000)
 await page.route('https://jetuna-test.invalid/**',r=>{
  const events=[{title:'Премьера',city:'Москва',venue:'Театр',event_date:'2035-01-01',event_time:'18:00',ticket_tiers:[],status:'active',id:'private-id',slug:'play',organizer_id:'private-user'}]
  return r.fulfill({json:r.request().url().includes('/rest/v1/events?')?events:[],headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}})
 })
 await page.goto(host+'/catalog')
 const key='jetuna-public-schedule-v1'
 await page.waitForFunction(k=>localStorage.getItem(k)?.includes('Премьера'),key)
 const snapshot=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
 assert.deepEqual(Object.keys(snapshot.events[0]).sort(),['city','day','time','title','venue'])
 await page.waitForFunction(()=>navigator.serviceWorker.controller)
 await page.context().setOffline(true)
 await page.goto(host+'/catalog?offline=1')
 await page.getByText('Премьера').waitFor()
 const search=page.getByRole('searchbox')
 await search.fill('Казань')
 await page.getByText('Ничего не найдено').waitFor()
 await search.fill('театр')
 await page.getByText('Премьера').waitFor()
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({at:1,events:[]})),key)
 await page.reload()
 await page.getByText(/Откройте афишу с интернетом/).waitFor()
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
 console.log('PASS offline public fields, search, expiry, 360px')
}finally{await browser.close()}

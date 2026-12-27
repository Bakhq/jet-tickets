import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { dateKey } from './src/lib/discovery.js'

const host=process.env.TEST_SITE_URL || 'http://127.0.0.1:4179'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined,args:['--no-sandbox']})
const event={slug:'sample',title:'Тестовая афиша',city:'Москва',venue:'Зал',category:'Концерт',day:'2099-05-02'}
async function test(path,width,stale) {
  const page=await browser.newPage({viewport:{width,height:760},serviceWorkers:'block',reducedMotion:'reduce'})
  page.setDefaultTimeout(16000)
  const detail=path.startsWith('/events/')
  const errors=[],queries=[]
  page.on('pageerror',e=>errors.push(e.message))
  let resume
  const pause=new Promise(resolve=>{resume=resolve})
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(url.pathname==='/public-schedule.json')return r.fulfill({json:{created:Date.now()-(stale?7200001:0),events:[event]}})
    if(url.origin===host)return r.continue()
    if(url.hostname!=='jetuna-test.invalid')return r.abort()
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
    if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204})
    if(url.pathname==='/rest/v1/events' && (!detail || url.searchParams.has('slug'))){
      queries.push(url.searchParams)
      if(queries.length===1)await pause
      return r.fulfill({headers,json:[{...event,id:'10000000-0000-4000-8000-000000000003',event_date:event.day,
        event_time:'18:00',status:'active',ticket_tiers:[{name:'Стандарт',price:2000,capacity:40,sold:0}]}]})
    }
    return r.fulfill({headers,json:[]})
  })
  try {
    await page.goto(host+path)
    const backup=page.getByRole('region',{name:'Резервная афиша'})
    if(!stale){
      await backup.getByText(event.title,{exact:true}).waitFor()
      assert.doesNotMatch(await backup.innerText(),/₽/)
      if(path==='/')assert.ok((await backup.boundingBox()).y<300)
    }
    const retry=page.getByRole('button',{name:'Повторить попытку'})
    await retry.waitFor()
    assert.equal(await backup.count(),stale?0:1)
    await retry.click()
    await page.getByText(/2\s*000\s*₽/).first().waitFor()
    assert.equal(await backup.count(),0)
    assert.equal(queries.length,2)
    for(const q of queries){
      if(detail){assert.equal(q.get('slug'),'eq.sample');continue}
      assert.equal(q.get('status'),'eq.active')
      assert.equal(q.get('event_date'),'gte.'+dateKey())
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(detail){
      // A definitive empty response must supersede a fresh backup.
      let finish
      const waitForBackup=new Promise(resolve=>{finish=resolve})
      await page.route('**/rest/v1/events?*',async r=>{
        if(r.request().method()==='OPTIONS')return r.fallback()
        await waitForBackup
        return r.fulfill({headers:{'access-control-allow-origin':'*'},json:[]})
      })
      await page.reload()
      try { await backup.getByText(event.title,{exact:true}).waitFor() }
      finally { finish() }
      await page.getByText('Событие не найдено',{exact:true}).waitFor()
      assert.equal(await backup.count(),0)
      assert.equal(await page.getByText(event.title,{exact:true}).count(),0)
    }
    assert.deepEqual(errors,[])
    console.log('PASS slow schedule, expiry and retry',path,width)
  } finally {resume();await page.close()}
}
try {
  await Promise.all([test('/',320,false),test('/catalog',390,false),test('/',1440,true)])
  await Promise.all([test('/calendar',320,false),test('/events/sample',390,false)])
} finally {await browser.close()}

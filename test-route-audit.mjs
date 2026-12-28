import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {dateKey} from './src/lib/discovery.js'
assert.equal(dateKey(new Date('2027-01-01T21:00:00Z')),'2027-01-02')
assert.equal(dateKey(new Date('2027-01-01T20:59:59Z')),'2027-01-01')
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4221'
const privateRoutes=['account','organizer','organizer/scan','organizer/profile','organizer/analytics','organizer/review','organizer/events/new','admin','admin/moderation']
for(const path of privateRoutes){
 const html=await readFile('dist/'+path+'/index.html','utf8')
 assert.ok(html.includes('noindex,nofollow'),path)
}
const paths='/ /catalog /catalog?view=schedule /venues /help /catalog/moscow /catalog/saint-petersburg /install /calendar /archive /artists /community /favorites /organizers /pricing /checkout /checkout/confirmation /auth /about /careers /contacts /refund /terms /privacy /missing-page'.split(' ')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']})
try{
 for(const [width,lang] of [[320,'ru'],[390,'tg'],[1440,'ru']]){
  const p=await browser.newPage({viewport:{width,height:820},serviceWorkers:'block'})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  await p.addInitScript(lang=>localStorage.setItem('jetuna:language',lang),lang)
  await p.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.fulfill({json:[],headers:{'access-control-allow-origin':'*'}}))
  for(const path of paths){
   await p.goto(host+path)
   await p.waitForFunction(()=>document.body.innerText.trim().length>40,null,{timeout:10000})
   const issues=await p.evaluate(async()=>{
    await document.fonts.ready
    return [document.documentElement.scrollWidth-innerWidth,document.querySelectorAll('a[href="#"],a[href=""]').length]
   })
   assert.deepEqual(issues,[0,0],path+' '+width)
  }
  if(width===390)for(const path of privateRoutes){
   await p.goto(host+'/'+path+'/')
   await p.waitForURL(host+'/auth',{timeout:10000})
  }
  assert.deepEqual(errors,[])
  console.log('PASS',width,lang,paths.length)
  await p.close()
 }
}finally{await browser.close()}

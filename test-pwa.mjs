import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4180'
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
try{
 const ctx=await browser.newContext(),page=await ctx.newPage()
 await page.goto(host+'/install')
 await page.getByRole('heading',{name:'Jetūna всегда под рукой'}).waitFor()
 const data=await page.evaluate(async()=>{await navigator.serviceWorker.ready;const names=(await caches.keys()).filter(n=>n.startsWith('jetuna-offline-'));if(names.length!==1)throw Error('Expected exactly one offline cache');return {manifest:await fetch('/manifest.webmanifest').then(x=>x.json()),controlled:Boolean(navigator.serviceWorker.controller),keys:(await caches.open(names[0]).then(c=>c.keys())).map(r=>new URL(r.url).pathname)}})
 assert.equal(data.manifest.display,'standalone');assert.ok(data.manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose.includes('maskable')));assert.deepEqual(data.keys.sort(),['/offline.html','/offline.js','/pwa/icon-192.png'])
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller))
 await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=async()=>{};event.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(event)})
 await page.getByRole('button',{name:'Установить Jetūna'}).click()
 await page.getByText('Установка отменена.',{exact:false}).waitFor()
 await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
 await page.getByText('Jetūna установлена.',{exact:true}).waitFor()
 assert.equal(await page.getByRole('button',{name:'Установить Jetūna'}).count(),0)
 await ctx.setOffline(true);await page.goto(host+'/account');await page.getByRole('heading',{name:'Нет подключения к интернету'}).waitFor()
 assert.equal(await page.getByText('Личные данные и билеты в офлайн-кеше не сохраняются.',{exact:false}).isVisible(),true)
 console.log('PASS production manifest, icon, service worker, offline fallback, only public fixed assets cached')
}finally{await browser.close()}


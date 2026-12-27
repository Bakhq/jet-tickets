import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4179'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']})
try{
 for(const width of [320,1440]){
  const page=await browser.newPage({viewport:{width,height:820},serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(20000)
  await page.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.abort())
  const main=page.locator('main')
  const totals=async expected=>assert.deepEqual((await main.locator('dd').allTextContents()).map(s=>s.replace(/\s/g,'')),expected)
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.goto(host+'/organizers')
  await main.getByRole('link',{name:'Стать организатором'}).waitFor()
  await fits()
  await main.locator('a[href="/pricing"]').click()
  await main.locator('dd').first().waitFor()
  await totals(['80000₽','4000₽','76000₽'])
  await fits()
  const price=main.getByLabel('Цена, ₽').first()
  await price.fill('0')
  await totals(['0₽','0₽','0₽'])
  await price.fill('1')
  await main.getByLabel('Количество билетов').first().fill('1')
  await totals(['1₽','0,05₽','0,95₽'])
  for(const value of ['','-1','1.2','1000001']){
   await price.fill(value)
   await main.getByRole('alert').waitFor()
   await totals(['—','—','—'])
  }
  await main.getByText('Вернуть пример').click()
  await main.getByText('+ Добавить категорию').click()
  await main.getByLabel('Цена, ₽').last().fill('3500')
  await main.getByLabel('Количество билетов').last().fill('10')
  await totals(['115000₽','5750₽','109250₽'])
  await page.getByLabel('Переключить на тоҷикӣ').click()
  await main.getByText('Ҳисобкунак',{exact:true}).waitFor()
  await totals(['115000₽','5750₽','109250₽'])
  await fits()
  await main.getByText('Нест кардани навъ 2').click()
  await totals(['80000₽','4000₽','76000₽'])
  await main.locator('a[href="/organizers"]').click()
  await main.getByText('Сабти ном',{exact:true}).waitFor()
  await fits()
  await main.getByText('Сабти ном',{exact:true}).click()
  await page.locator('input[name="companyName"]').waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS calculator, RU/TJ, organizer signup',width)
  await page.close()
 }
}finally{await browser.close()}

import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const host = process.env.TEST_SITE_URL || 'http://127.0.0.1:4179'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined,args:['--no-sandbox']})
const destinations = {
  '/why':'Почему Jetūna?', '/venues':'Площадки',
  '/':'', '/about':'О нас', '/contacts':'Контакты', '/help':'Помощь зрителям', '/careers':'Вакансии',
  '/install':'Jetūna всегда под рукой', '/catalog':'Афиша событий',
  '/catalog?free=1':'Афиша событий', '/community':'Люди, которые нас объединяют.',
  '/calendar':'Культурный календарь', '/archive':'Архив событий',
  '/artists':'Артисты нашего сообщества', '/favorites':'Избранное',
  '/refund':'Возврат билета', '/terms':'Условия использования',
  '/organizers':'Организаторам', '/pricing':'Тарифы для организаторов',
  '/privacy':'Политика конфиденциальности', '/organizer':'Вход в Jetūna'
}
async function run(width) {
  const page = await browser.newPage({viewport:{width,height:720},serviceWorkers:'block',hasTouch:width<800})
  page.setDefaultTimeout(9000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin===host)return route.continue()
    if(url.hostname==='jetuna-test.invalid')return route.fulfill({json:[],headers:{'access-control-allow-origin':'*'}})
    return route.abort()
  })
  await page.goto(host+'/')
  assert.equal(await page.getByLabel('Переключить на тоҷикӣ').innerText(),'TJ')
  await page.locator('footer a[href="/about"]').click()
  for (const [title,lang] of [['О нас','ru'],['Дар бораи мо','tg']]) {
    await page.getByRole('heading',{name:title,exact:true}).waitFor()
    assert.doesNotMatch(await page.locator('body').innerText(),/памирского|помириён/i)
    assert.equal(await page.locator('main a').getAttribute('href'),'/contacts')
    const lead=await page.locator('main > p').innerText()
    assert.equal(await page.locator('meta[name=description]').getAttribute('content'),lead)
    await page.getByLabel(lang==='ru'?'Переключить на тоҷикӣ':'Переключить на русский').click()
  }
  await page.locator('main a').click()
  await page.getByRole('heading',{name:'Контакты',exact:true}).waitFor()
  const links=page.locator('footer a')
  await links.first().waitFor()
  assert.deepEqual((await links.evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')))).sort(),Object.keys(destinations).sort())
  for(const [href,title] of Object.entries(destinations)){
    const link=page.locator('footer a[href="'+href+'"]')
    await link.evaluate(a=>a.scrollIntoView({block:'center'}))
    if(width<800)await link.tap()
    else await link.click()
    await page.waitForURL(host+(href==='/organizer'?'/auth':href))
    if(title)await page.getByRole('heading',{name:title,exact:true,level:1}).waitFor()
    if(href==='/about'||href==='/contacts'){
      assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'H1')
      await page.locator('footer a[href="'+href+'"]').click()
    }
    if(href==='/catalog?free=1')await page.getByRole('button',{name:/Сбросить фильтры/}).waitFor()
    await page.waitForFunction(()=>window.scrollY===0,null,{timeout:3000})
    assert.equal(await page.evaluate(()=>window.scrollY),0,width+' '+href)
  }
  assert.deepEqual(errors,[])
  console.log('PASS footer',width)
  await page.close()
}
try {for(const w of [390,320,1440])await run(w)} finally {await browser.close()}

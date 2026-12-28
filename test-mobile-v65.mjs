import {eventIcs} from './src/lib/calendar.js'
const reminderEvent={rawDate:'2027-05-02',time:'18:00',city:'Москва',notes:['Начало в 18:00, окончание в 21:00.'],title:'Концерт',id:'concert'}
assert.match(eventIcs(reminderEvent,60),/DTEND:20270502T180000Z/)
assert.match(eventIcs(reminderEvent,60),/TRIGGER:-PT60M/)
assert.doesNotMatch(eventIcs(reminderEvent),/VALARM/)
import jsQR from 'jsqr'
import {posterPrice} from "./src/lib/socialPoster.js"
assert.equal(posterPrice({priceFrom:2000,tiers:[{},{}]}).replace(/\s/g,""),"от2000₽")
assert.equal(posterPrice({freeRegistrationEnabled:true}),"Бесплатная регистрация")
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {stat,readFile} from 'node:fs/promises'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4200'
const authHost='https://jetuna-test.invalid'
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const event={id:'10000000-0000-4000-8000-000000000003',slug:'test-concert',title:'Бахром Кодир — «Квартирник»',category:'Концерт',event_date:'2099-05-02',event_time:'18:00',city:'Москва',venue:'Тестовый зал',status:'active',cover_image_url:'/images/bakhrom-kodir-2027.webp',age_rating:'12+',notes:['Стоимость билета — 1 500 ₽.'],ticket_tiers:[{id:'10000000-0000-4000-8000-000000000004',name:'Стандартный',price:2000,capacity:40,sold:0,sort_order:0}]}
const user={id:'10000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'synthetic@example.invalid',app_metadata:{provider:'email'},user_metadata:{},is_anonymous:false}
const profile={id:user.id,role:'organizer',is_admin:false,full_name:'Тестовый организатор',email:user.email}
const current=()=>{const t=Math.floor(Date.now()/1000),encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');return {access_token:encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:user.id,role:'authenticated',aud:'authenticated',aal:'aal1',iat:t,exp:t+3600})+'.synthetic_signature',refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:t+3600,user}}
async function makePage(width,auth=false){
 const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',hasTouch:width<761,reducedMotion:'reduce'})
 const errors=[],writes=[],resources=[]
 page.on('pageerror',err=>errors.push(String(err)))
 page.on('request',req=>resources.push(req.url()))
 if(auth)await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),current())
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),method=r.request().method()
  if(u.origin===host||u.protocol==='data:'||u.protocol==='blob:')return r.continue()
  if(u.origin!==authHost)return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  const send=data=>r.fulfill({status:200,headers,body:JSON.stringify(data)})
  const isObject=r.request().headers().accept?.includes('vnd.pgrst.object')
  if(u.pathname==='/auth/v1/user')return send(user)
  if(u.pathname.endsWith('/profiles'))return send(isObject?profile:[profile])
  if(u.pathname.endsWith('/artists'))return send([{display_name:'Фируз',slug:'firuz',published:true,description:''}])
  if(u.pathname.endsWith('/artist_events'))return send([{artist_slug:'firuz',event_id:event.id}])
  if(u.pathname.endsWith('/events'))return send(isObject?event:[event])
  if(u.pathname.endsWith('/home_editorial'))return send(isObject?{intro:null,featured:null}:[])
  if(u.pathname.endsWith('/record_event_view'))return r.fulfill({status:204,headers})
  if(method!=='GET')writes.push(method+' '+u.pathname)
  return send(isObject?null:[])
 })
 return {page,errors,writes,resources}
}
const fits=async(page,label)=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflows')
try{
 {
  const {page,errors}=await makePage(360,true)
  page.setDefaultTimeout(9000)
  const ops=[]
  await page.route('**/rpc/loyalty*',async r=>{
   if(r.request().method()!=='POST')return r.fallback()
   const {op}=r.request().postDataJSON()
   ops.push(op)
   const json=op==='owners'?[{id:'10000000-0000-4000-8000-000000000022',name:'Тестовая студия'}]:
    {enabled:true,silver:200,gold:500,silver_pct:5,gold_pct:10,points:150,pct:0,visits:1,friends:1,code:'10000000-0000-4000-8000-000000000033'}
   return r.fulfill({json,headers:{'access-control-allow-origin':'*'}})
  })
  await page.goto(host+'/account?section=loyalty')
  await page.getByText('Старт · 150 баллов').waitFor()
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'),'75')
  await page.getByText('Пригласить друга',{exact:true}).click()
  assert.match(await page.getByLabel('Ссылка для друга').inputValue(),/friend=10000000-/)
  await fits(page,'loyalty card')
  await page.getByRole('button',{name:'Удалить карту',exact:true}).click()
  await page.getByRole('button',{name:'Отмена',exact:true}).click()
  assert.ok(ops.every(op=>['owners','card'].includes(op)))
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS loyalty progress, invite and cancellation at 360px')
 }
 {
  const {page,errors}=await makePage(390)
  page.setDefaultTimeout(7500)
  await page.goto(host)
  await page.locator('.plus-lead').waitFor()
  await page.getByRole('button',{name:'Переключить на тоҷикӣ'}).click()
  await page.getByText('Ҳунармандони мо').waitFor()
  await page.reload()
  await page.getByText('Ҳунармандони мо').waitFor()
  await fits(page,'tg')
  await page.getByRole('button',{name:'Переключить на русский'}).click()
  await page.getByRole('button',{name:/Фильтры/}).click()
  await page.getByLabel('Категория').waitFor()
  await page.route('**/rest/v1/events?*',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:[
   event,{...event,slug:'old',title:'Прошедший концерт',moderation_revision:2,event_date:'2020-05-01'},
   {...event,slug:'hidden',title:'Не проверено',moderation_revision:0,event_date:'2020-05-03'}
  ]}))
  await page.goto(host+'/archive')
  await page.getByText('Прошедший концерт',{exact:false}).waitFor()
  assert.equal(await page.getByText(/Не проверено/).count(),0)
  assert.equal(await page.getByText(event.title).count(),0)
  await fits(page,'archive')
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS RU/TG, mobile search, moderated archive')
 }
 {
  const {page,errors}=await makePage(390,true)
  page.setDefaultTimeout(7500)
  event.organizer_id=user.id
  let saved=null
  await page.route('**/rpc/organizer_capacity*',async r=>{
    saved=r.request().postDataJSON()
    await r.fulfill({json:'saved',headers:{'access-control-allow-origin':'*'}})
  })
  await page.goto(host+'/organizer/events/test-concert/edit')
  const input=page.getByLabel('Количество билетов',{exact:true})
  const save=page.getByRole('button',{name:'Сохранить количество'})
  assert.equal(await input.inputValue(),'40')
  await input.fill('0')
  assert.ok(await save.isDisabled())
  await input.fill('60')
  await save.click()
  await page.getByText('Количество билетов сохранено.').waitFor()
  assert.deepEqual(saved,{tier_id_arg:event.ticket_tiers[0].id,previous_limit:40,new_limit:60})
  await fits(page,'organizer capacity')
  assert.deepEqual(errors,[])
  delete event.organizer_id
  await page.close()
  console.log('PASS organizer capacity')
 }
 {
  const {page,resources,errors}=await makePage(390,true)
  await page.goto(host+'/events/test-concert/#demo-gift='+event.ticket_tiers[0].id)
  await page.getByRole('timer').waitFor()
  assert.equal(await page.getByRole('dialog').count(),0)
  assert.equal(await page.getByText(/Тестовая покупка|Подарить билет|Выбрать места/).count(),0)
  await page.goto(host+'/account?section=tickets#claim='+event.id)
  await page.getByText('Предстоящие', {exact:false}).first().waitFor()
  assert.equal(await page.getByText(/демобилет|демоподарок|Принять в мои билеты/i).count(),0)
  await page.goto(host+'/organizer/scan')
  await page.waitForURL(host+'/account?section=team')
  await page.getByLabel('ID Jetūna',{exact:true}).waitFor()
  assert.equal(await page.getByText(/Сканер демобилетов/).count(),0)
  assert.ok(!resources.some(url=>url.includes('/rpc/demo_')))
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS retired demo routes, links and RPCs')
 }
 assert.ok((await stat('src/assets/editorial/hero-mobile.webp')).size < (await stat('src/assets/editorial/hero.webp')).size*.60,'mobile hero reduced by at least 40%')
 {
  const {page,errors}=await makePage(390)
  await page.addInitScript(()=>localStorage.setItem('jetuna:favorites','["test-concert"]'))
  await page.route('**/rest/v1/events?*',route=>route.fulfill({headers:{'access-control-allow-origin':'*'},json:[
    event,{...event,id:'two',slug:'second',title:'Второй концерт',event_date:'2099-05-03'}
  ]}))
  await page.goto(host+'/catalog')
  const toggle=page.getByRole('button',{name:/Сначала для меня/})
  await toggle.waitFor({timeout:8000})
  const first=page.locator('.editorial-event h3').first()
  assert.equal(await first.innerText(),event.title)
  await toggle.click()
  assert.equal(await first.innerText(),'Второй концерт')
  await toggle.click()
  assert.equal(await first.innerText(),event.title)
  assert.deepEqual(errors,[])
  await page.close()
 }
 {
  const {page,errors}=await makePage(390)
  await page.route('**/rest/v1/events?*',r=>r.abort())
  await page.route('**/public-schedule.json',r=>r.fulfill({json:{created:Date.now(),events:[
    {slug:event.slug,title:event.title,day:event.event_date,city:event.city,image:event.cover_image_url}
  ]}}))
  for(const path of ['/','/catalog','/events/'+event.slug]){
    await page.goto(host+path)
    const backup=page.getByRole('region',{name:'Резервная афиша'})
    await backup.getByText(event.title,{exact:true}).waitFor({timeout:12000})
    assert.equal(await backup.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>0}),true)
    assert.equal(await page.getByText('Подарить билет').count(),0)
    await fits(page,'backup '+path)
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
 {
  const {page}=await makePage(390)
  const start=Date.parse('2099-05-02T15:00:00Z')
  await page.clock.setFixedTime(new Date(start-90061000))
  await page.goto(host+'/events/test-concert')
  const timer=page.getByRole('timer')
  await timer.waitFor({timeout:5000})
  assert.deepEqual(await timer.locator('strong').allTextContents(),['01','01','01','01'])
  await page.clock.setFixedTime(new Date(start-1000))
  await timer.locator("strong").first().filter({hasText:"00"}).waitFor({timeout:3000})
  assert.deepEqual(await timer.locator('strong').allTextContents(),['00','00','00','01'])
  await page.clock.setFixedTime(new Date(start))
  await timer.waitFor({state:'detached',timeout:3000})
  await page.close()
 }
 for(const w of [320,390,430]){
  const {page,errors,writes,resources}=await makePage(w)
  await page.goto(host);await page.locator('.premium-featured-event').waitFor()
  const dock=page.getByRole('navigation',{name:'Быстрые разделы'})
  await dock.waitFor()
  assert.equal(await dock.getByRole('link').count(),5)
  assert.equal(await dock.getByRole('link',{name:'Главная'}).getAttribute('aria-current'),'page')
  assert.ok(await dock.getByRole('link').evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44&&e.getBoundingClientRect().width>=44)))
  const hero=await page.locator('.plus-poster').evaluate(e=>e.currentSrc)
  assert.ok(hero.endsWith(event.cover_image_url));assert.ok(!resources.some(url=>/\/hero-[^-]+\.webp$/.test(url)))
  await fits(page,'home '+w)
  const menu=page.getByRole('button',{name:'Меню'}),drawer=page.getByRole('navigation',{name:'Мобильная навигация'})
  await menu.click();await drawer.waitFor();await page.keyboard.press('Escape')
  assert.equal(await menu.getAttribute('aria-expanded'),'false')
  assert.equal(await menu.evaluate(e=>document.activeElement===e),true)
  await menu.click();await drawer.waitFor()
  await page.locator('#category-title').scrollIntoViewIfNeeded()
  await page.locator('#category-title').click()
  assert.equal(await drawer.count(),0)
  await menu.click();await drawer.getByRole('link',{name:'Артисты'}).click()
  await page.getByRole('heading',{name:'Артисты нашего сообщества'}).waitFor()
  assert.equal(await drawer.count(),0);await fits(page,'artists '+w)
  await dock.getByRole('link',{name:'Календарь'}).click();await page.getByRole('heading',{name:'Культурный календарь'}).waitFor()
  await page.getByRole('button',{name:'Следующий месяц'}).click()
  await fits(page,'calendar '+w)
  assert.equal(await dock.getByRole('link',{name:'Календарь'}).getAttribute('aria-current'),'page')
  await dock.getByRole('link',{name:'Афиша'}).click();await page.locator('.premium-featured-event').waitFor()
  const filters=page.locator('.filter-toggle')
  const price=page.locator('#catalog-options select').last()
  assert.equal(await price.isVisible(),false)
  await filters.click()
  await price.selectOption('1000')
  await page.getByRole('heading',{name:'Нет подходящих событий'}).waitFor()
  await price.selectOption('2000')
  await page.locator('.premium-featured-event').waitFor()
  await fits(page,'expanded filters '+w)
  await filters.click()
  await page.getByLabel('Поиск по названию').fill('Firuz Москва')
  await page.locator('.premium-featured-event').waitFor()
  await page.getByRole('link',{name:'Москва',exact:true}).click()
  await page.getByRole('heading',{name:'Афиша Москвы'}).waitFor()
  assert.equal(await page.getByLabel('Поиск по названию').inputValue(),'Firuz Москва')
  assert.equal(new URL(page.url()).searchParams.get('max'),'2000')
  await page.getByRole('button',{name:'Убрать ограничение цены'}).click()
  assert.equal(new URL(page.url()).searchParams.has('max'),false)
  await fits(page,'city '+w)
  await page.getByLabel('Поиск по названию').fill('Bahrom Qodir')
  await page.locator('.premium-featured-event').waitFor()
  await page.getByLabel('Поиск по названию').fill('не найдено')
  await page.getByRole('heading',{name:'Нет подходящих событий'}).waitFor()
  await page.getByRole('button',{name:'Сбросить фильтры ×'}).click()
  await page.locator('.premium-featured-event').click()
  await page.getByRole('heading',{name:event.title}).waitFor();await fits(page,'event '+w)
  const timer=page.getByRole('timer')
  await timer.waitFor({timeout:5000})
  assert.equal(await timer.locator('strong').count(),4)
  assert.ok(await timer.evaluate(t=>[t,...t.children].every(n=>n.scrollWidth<=n.clientWidth)))
  if(w===390){
    await page.getByLabel("Напомнить о мероприятии").selectOption("180")
    const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Добавить в мой календарь"}).click()])
    assert.match(await readFile(await download.path(),"utf8"),/TRIGGER:-PT180M/)
  }
  await page.locator('.ticket-jump').click()
  assert.equal(await page.evaluate(()=>document.activeElement.id),'event-access')
  const visible=(await page.locator('.premium-detail-content').innerText()).replace(/\s/g,'')
  assert.ok(visible.includes('2000₽')&&!visible.includes('1500₽'))
  assert.ok(await page.getByText('Продажа билетов временно недоступна.',{exact:true}).isVisible())
  assert.equal(await page.getByText(/Выбрать места|Тестовая покупка|Подарить билет|демобилет/i).count(),0)
  await page.getByRole('button',{name:'Поделиться'}).click()
  if(w===320||w===390){
    if(w===390)await page.getByLabel('Сначала показать афишу').check()
    for(const [name,height] of [['Пост 4:5',1350],['Сторис 9:16',1920]]){
      const format=page.getByRole('button',{name,exact:true})
      if(w===390){
        await format.click()
        await page.getByRole('link',{name:'Скачать PNG · 1080 × '+height}).waitFor()
        const preview=page.getByRole('img',{name:/Предпросмотр афиши/})
        assert.equal(await preview.evaluate(async img=>{await img.decode();return img.naturalHeight}),height)
        await fits(page,'poster preview')
      }
      const pending=page.waitForEvent('download',{timeout:10000})
      await (w===390?page.getByRole('link',{name:/Скачать PNG/}):format).click()
      const file=await pending
      const png=await readFile(await file.path())
      assert.equal(png.readUInt32BE(16),1080)
      assert.equal(png.readUInt32BE(20),height)
      assert.ok(png.length>20000)
      const pixels=await page.evaluate(async ({data,height})=>{
        const blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))])
        const bitmap=await createImageBitmap(blob)
        const ctx=new OffscreenCanvas(240,240).getContext('2d')
        ctx.drawImage(bitmap,-780,-(height-(height===1920?230:60)-245))
        return Array.from(ctx.getImageData(0,0,240,240).data)
      },{data:png.toString('base64'),height})
      assert.equal(jsQR(new Uint8ClampedArray(pixels),240,240)?.data,'https://jetona.ru/events/test-concert/')
    }
  }
  await page.getByRole('button',{name:'Скопировать ссылку'}).waitFor();await page.keyboard.press('Escape')
  await dock.getByRole('link',{name:'Избранное'}).click();await page.getByRole('heading',{name:'Избранное',exact:true}).waitFor()
  await page.getByRole('heading',{name:'Пока нет сохранённых событий'}).waitFor()
  await fits(page,'favorites '+w)
  // Last footer control must remain above the fixed dock when scrolled to the bottom.
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
  assert.ok(await page.evaluate(()=>document.querySelector('footer').getBoundingClientRect().bottom<=document.querySelector('.jet-mobile-dock').getBoundingClientRect().top+1))
  await dock.getByRole('link',{name:'Войти'}).click()
  await page.waitForURL('**/auth');await fits(page,'auth '+w)
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[])
  await page.close()
  console.log('PASS mobile navigation, responsive hero, catalog, share, favorites, footer safe space, auth and price at '+w+'px')
 }
 const {page,errors}=await makePage(390,true)
 await page.goto(host+'/organizer');await page.getByRole('navigation',{name:'Кабинет организатора'}).waitFor()
 await fits(page,'organizer')
 await page.getByRole('navigation',{name:'Кабинет организатора'}).getByRole('link',{name:'Создать афишу'}).click()
 await page.getByText('Основная информация',{exact:true}).waitFor();await fits(page,'organizer event form')
 await page.getByRole('navigation',{name:'Кабинет организатора'}).getByRole('link',{name:'Настройки аккаунта'}).click()
 await page.waitForURL(host+'/account?section=profile')
 await page.getByRole('navigation',{name:'Разделы личного кабинета'}).waitFor()
 await fits(page,'account')
 assert.deepEqual(errors,[]);await page.close()
 const desktop=await makePage(1440)
 await desktop.page.goto(host);await desktop.page.locator('.premium-featured-event').waitFor()
 assert.equal(await desktop.page.getByRole('navigation',{name:'Быстрые разделы'}).count(),0)
 assert.ok(await desktop.page.getByRole('navigation',{name:'Основная навигация'}).isVisible())
 assert.doesNotMatch(await desktop.page.locator('.plus-poster').evaluate(e=>e.currentSrc),/hero-mobile-/)
 await desktop.page.close()
 console.log('PASS organizer creation, account, desktop layout and mobile media selection')
}finally{await browser.close()}

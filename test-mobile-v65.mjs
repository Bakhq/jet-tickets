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
  const {page,errors}=await makePage(320,true)
  page.setDefaultTimeout(7500)
  const target=event.ticket_tiers[0].id
  let hold=null
  await page.route('**/rpc/demo_cart*',async r=>{
    const params=r.request().postDataJSON()
    assert.equal(params.target,target)
    if(params.action==='reserve'){
      assert.deepEqual(params.selection,[1,2])
      assert.equal(params.expected,2000)
      assert.equal(params.coupon,'PAMIR10')
      hold={id:event.id,tier:target,seats:[1,2],seconds:900,total:3600,promo:params.coupon}
    }
    if(params.action==='confirm')assert.equal(params.reservation,event.id)
    const json=params.action==='confirm'?{status:'issued'}:{status:'ready',occupied:[3],price:2000,...hold}
    await r.fulfill({json,headers:{'access-control-allow-origin':'*'}})
  })
  const press=name=>page.getByRole('button',{name,exact:true}).click()
  await page.goto(host+'/events/test-concert')
  await press('Выбрать места · демо')
  const cart=page.getByRole('dialog',{name:'Тестовая корзина'})
  await cart.locator('button[disabled][aria-label="Ряд 1 · место 3"]').waitFor()
  await press('Ряд 1 · место 1')
  await press('Ряд 1 · место 2')
  await cart.getByPlaceholder('Введите промокод').fill('PAMIR10')
  await cart.getByText(/3.600 ₽/).waitFor()
  assert.ok(await cart.evaluate(d=>d.scrollWidth<=d.clientWidth))
  await press('Зарезервировать на 15 минут')
  await cart.getByRole('timer').waitFor()
  await page.reload()
  await press('Выбрать места · демо')
  await press('Получить демобилеты')
  await cart.getByText('Демобилеты сохранены').waitFor()
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS cart, occupied seat, promo, reservation restore and confirmation')
 }
 {
  const {page,errors}=await makePage(390,true)
  page.setDefaultTimeout(7500)
  const token=event.ticket_tiers[0].id,code=event.id
  let claimed=false,used=false
  await page.route('**/rpc/demo_wallet*',async r=>{
    const params=r.request().postDataJSON()
    const item={id:user.id,mine:true,code,title:event.title,day:'02.05.2099',time:'18:00',venue:event.venue,tier:'Входной',recipient:'Лола',message:'С праздником!',status:'active'}
    let data
    switch(params.action){
      case 'issue': assert.equal(params.recipient,item.recipient);data={invitation:token};break
      case 'claim': assert.equal(params.token,token);claimed=true;data={status:'claimed'};break
      case 'list': data=claimed?[item]:[];break
      case 'events': data=[{id:event.id,title:event.title,day:item.day}];break
      case 'scan': assert.equal(params.target,event.id);assert.equal(params.token,code);data={status:used?'already_checked_in':'ok'};used=true;break
      default: throw Error('unexpected action')
    }
    await r.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})
  })
  await page.goto(host+'/events/test-concert')
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Подарить билет')
  await page.getByLabel('Кому',{exact:true}).fill('Лола')
  await page.getByLabel('Поздравление').fill('С праздником!')
  await click('К тестовой оплате')
  await page.getByRole('button',{name:/Оплатить в демо/}).click()
  await click('Создать одноразовую ссылку')
  const link=await page.getByLabel('Одноразовая ссылка').inputValue()
  assert.equal(link,'https://jetona.ru/account/?section=tickets#claim='+token)
  await page.goto(link.replace('https://jetona.ru',host))
  await click('Принять в мои билеты')
  await page.getByText('С праздником!').waitFor()
  await fits(page,'wallet')
  const qr=page.getByAltText('QR демобилета')
  const pixels=await qr.evaluate(async img=>{
    await img.decode()
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=300
    const ctx=canvas.getContext('2d')
    ctx.drawImage(img,0,0,300,300)
    return Array.from(ctx.getImageData(0,0,300,300).data)
  })
  assert.equal(jsQR(new Uint8ClampedArray(pixels),300,300)?.data,code)
  const [pdf]=await Promise.all([page.waitForEvent('download'),click('Скачать PDF')])
  assert.equal((await readFile(await pdf.path())).subarray(0,4).toString(),'%PDF')
  await page.goto(host+'/organizer/scan')
  await page.getByLabel('Событие для проверки').selectOption(event.id)
  for(const label of ['Тестовый проход отмечен','Билет уже использован']){
    await page.getByPlaceholder('Код под QR демобилета').fill(code)
    await click('Проверить')
    await page.getByText(label,{exact:true}).waitFor()
    await click('Сканировать следующий')
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS demo wallet, QR, PDF, check-in and duplicate')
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
  const hero=await page.locator('.premium-hero-image').evaluate(e=>e.currentSrc)
  assert.match(hero,/hero-mobile-/);assert.ok(!resources.some(url=>/\/hero-[^-]+\.webp$/.test(url)))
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
  await page.getByLabel('Поиск по названию').fill('Firuz Москва')
  await page.locator('.premium-featured-event').waitFor()
  await page.getByRole('link',{name:'Москва',exact:true}).click()
  await page.getByRole('heading',{name:'Афиша Москвы'}).waitFor()
  assert.equal(await page.getByLabel('Поиск по названию').inputValue(),'Firuz Москва')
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
  const visible=(await page.locator('.premium-detail-content').innerText()).replace(/\s/g,'')
  assert.ok(visible.includes('2000₽')&&!visible.includes('1500₽'))
  assert.ok(await page.getByText('Продажа билетов временно недоступна.',{exact:true}).isVisible())
  await page.getByText('Подарить билет',{exact:true}).click()
  await page.getByText(/Покупка в подарок пока недоступна/).waitFor()
  const gift=page.getByRole('dialog',{name:'Черновик подарка'})
  const previewGift=gift.getByRole('region',{name:'Предпросмотр подарка'})
  await gift.getByLabel('Кому').fill('Лола')
  await gift.getByLabel('Поздравление').fill('С днём рождения!')
  const draft=await previewGift.innerText()
  assert.ok(draft.includes('Лола')&&draft.includes('С днём рождения!')&&draft.replace(/\s/g,'').includes('2000₽'))
  assert.ok(await gift.evaluate(d=>d.scrollWidth<=d.clientWidth))
  const pressDemo=name=>page.getByRole('dialog').getByRole('button',{name}).click({timeout:4000})
  await pressDemo('К тестовой оплате')
  await pressDemo('Имитировать отказ банка')
  assert.equal(await page.getByText('Платёж отклонён · тест').isVisible(),true)
  await pressDemo('Вернуться к выбору')
  assert.equal(await gift.getByLabel('Кому').inputValue(),'Лола')
  await gift.getByText('Очистить черновик').click()
  assert.equal(await gift.getByText('К тестовой оплате').isDisabled(),true)
  assert.equal(await gift.getByLabel('Кому').inputValue(),'')
  await gift.getByLabel('Кому').fill('Фируз')
  await page.keyboard.press('Escape')
  await page.getByText('Подарить билет',{exact:true}).click()
  assert.equal(await gift.getByLabel('Кому').inputValue(),'')
  await gift.getByLabel('Кому').fill('Лола')
  await pressDemo('К тестовой оплате')
  await pressDemo(/Оплатить в демо/)
  if(w===390){
    const link=await page.getByLabel('Демоссылка на подарок').inputValue()
    assert.equal(link,'https://jetona.ru/events/test-concert/#demo-gift='+event.ticket_tiers[0].id)
    const sender=page.getByRole('dialog')
    for(const name of ['Telegram','WhatsApp']){
      const href=await sender.getByRole('link',{name}).getAttribute('href')
      assert.ok(decodeURIComponent(href).includes(link))
    }
    const other=await makePage(320)
    await other.page.goto(link.replace('https://jetona.ru',host))
    const recipient=other.page.getByRole('dialog',{name:'Демоподарок'})
    await recipient.waitFor({timeout:8000})
    assert.doesNotMatch(await recipient.innerText(),/Лола|₽/)
    await recipient.getByText('Принять подарок в демо').click()
    await recipient.getByText('Завершить демо').click()
    await recipient.waitFor({state:'hidden',timeout:4000})
    await other.page.goto(link.replace('https://jetona.ru',host)+'invalid')
    await other.page.getByText(/Тариф для демонстрации недоступен/).waitFor({timeout:5000})
    assert.deepEqual(other.writes,[])
    assert.deepEqual(other.errors,[])
    await other.page.close()
  }
  await pressDemo('Посмотреть как получатель')
  assert.ok(!(await page.getByRole('dialog').innerText()).includes('₽'))
  await pressDemo('Принять подарок в демо')
  await pressDemo('Имитировать проход')
  await pressDemo('Проверить повторный проход')
  assert.ok(await page.getByText('Повторный проход запрещён').isVisible())
  await pressDemo('Завершить демо')
  await page.getByRole('button',{name:'Тестовая покупка'}).click()
  await pressDemo('К тестовой оплате')
  await pressDemo('Имитировать отказ банка')
  await pressDemo(/Повторить тест/)
  await pressDemo('Открыть демобилет')
  assert.equal(await page.getByRole('dialog').locator('img,canvas,svg').count(),0)
  await pressDemo('Завершить демо')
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
 await page.getByRole('navigation',{name:'Разделы личного кабинета'}).waitFor()
 await fits(page,'account')
 assert.deepEqual(errors,[]);await page.close()
 const desktop=await makePage(1440)
 await desktop.page.goto(host);await desktop.page.locator('.premium-featured-event').waitFor()
 assert.equal(await desktop.page.getByRole('navigation',{name:'Быстрые разделы'}).count(),0)
 assert.ok(await desktop.page.getByRole('navigation',{name:'Основная навигация'}).isVisible())
 assert.doesNotMatch(await desktop.page.locator('.premium-hero-image').evaluate(e=>e.currentSrc),/hero-mobile-/)
 await desktop.page.close()
 console.log('PASS organizer creation, account, desktop layout and mobile media selection')
}finally{await browser.close()}

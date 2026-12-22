import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'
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
 assert.ok((await stat('src/assets/editorial/hero-mobile.webp')).size < (await stat('src/assets/editorial/hero.webp')).size*.60,'mobile hero reduced by at least 40%')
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
  await page.getByLabel('Поиск по названию').fill('не найдено')
  await page.getByRole('heading',{name:'Нет подходящих событий'}).waitFor()
  await page.getByRole('button',{name:'Сбросить фильтры ×'}).click()
  await page.locator('.premium-featured-event').click()
  await page.getByRole('heading',{name:event.title}).waitFor();await fits(page,'event '+w)
  const visible=(await page.locator('.premium-detail-content').innerText()).replace(/\s/g,'')
  assert.ok(visible.includes('2000₽')&&!visible.includes('1500₽'))
  assert.ok(await page.getByText('Продажа билетов временно недоступна.',{exact:true}).isVisible())
  await page.getByRole('button',{name:'Поделиться'}).click()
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

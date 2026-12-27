import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4188'
const org='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',buyer='10000000-0000-4000-8000-000000000003'
const calls=[],writes=[],errors=[]
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
async function setup(uid,width=390){
 const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'})
 const user=uid?{id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false,factors:uid===admin?[{id:'10000000-0000-4000-8000-000000000099',factor_type:'totp',status:'verified'}]:[]}:null
 if(uid){const token=[{alg:'HS256',typ:'JWT'},{sub:uid,aal:uid===admin?'aal2':'aal1',exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.synthetic_signature';await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),{access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})}
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname.endsWith('/profiles'))return send([{id:uid,role:uid===buyer?'customer':'organizer',is_admin:uid===admin}])
  if(url.pathname.endsWith('/auth/v1/user'))return send(user)
  if(url.pathname.endsWith('/organizer_event_summary'))return send([{event_id:org,title:'Встреча',status:'active',event_date:'2035-10-10',capacity:0,sold:0,revenue:0}])
  if(url.pathname.endsWith('/rpc/guest_pass')){
   const {event_arg,action_arg,key_arg}=req.postDataJSON()
   assert.equal(event_arg,org)
   const guest=calls[2]
   if(action_arg==='issue')return send({state:'issued',token:buyer,label:guest.label})
   assert.equal(key_arg,buyer)
   if(guest.admitted_at)return send({state:'used',label:guest.label})
   if(action_arg==='inspect')return send({state:'valid',label:guest.label})
   assert.equal(action_arg,'admit')
   guest.admitted_at=new Date().toISOString()
   return send({state:'accepted',label:guest.label})
  }
  if(url.pathname.endsWith('/rpc/participant_list')){
   const base={event_id:org,title:'Встреча',event_date:'2035-10-10',recorded:'2035-01-01T10:00:00Z',quantity:1,person:'account01',source:'order',label:'Анна',state:'paid'}
   return send([{...base,reference:'R123',entered:base.recorded},{...base,event_id:admin,title:'Концерт',state:'refunded',reference:'R222'},
    {...base,source:'free',person:'anon123',label:null,state:'registered'},
    ...Array.from({length:26},(_,i)=>({...base,source:'guest',state:'invited',label:i?'Гость '+i:'  =TEST',person:'guest'+i}))])
  }
  if(url.pathname.endsWith('/rpc/promo_report'))return send({at:'2027-01-10T12:00:00Z',rows:[
   {code:'JET10',state:'on',kind:'percent',amount:10,held:1,used:2,saved:400,cap:7},
   {code:'-TEST',state:'off',kind:'rub',amount:20,held:0,used:1,saved:20,buyer:'private'}
  ]})
  if(url.pathname.endsWith('/rpc/promo_settings')){
   const {settings}=req.postDataJSON()
   if(settings)assert.equal(settings.promo_limit,7)
   return send({amount:10,kind:'percent',held:1,used:2,saved:400,...settings})
  }
  if(url.pathname.endsWith('/rpc/set_promo'))return send(true)
  if(url.pathname.endsWith('/event_outreach_drafts')){
   if(method==='GET')return send(calls.filter(r=>r.id!=='2'))
   if(method==='POST'){
    const row={...req.postDataJSON(),id:String(calls.length+1)}
    calls.push(row)
    return send(row)
   }
   if(method==='DELETE')return send({id:'2'})
  }
  else if(method!=='GET')writes.push(url.pathname)
  return send([])
 })
 return page
}
try{
 const page=await setup(org)
 page.setDefaultTimeout(25000)
 await page.goto(host+'/organizer')
 await page.getByText('Промокоды и приглашённые гости').click()
 await page.getByLabel('Выберите событие').selectOption(org)
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 const panel=page.locator('section').filter({has:page.getByRole('button',{name:/Покупатели и гости/})}).last()
 await page.getByRole('button',{name:/Покупатели и гости/}).click()
 await panel.getByText('Записей — 29 · Отметок входа — 1').waitFor()
 await panel.getByText('Сводка по входу',{exact:true}).click()
 await panel.getByText('Отмечено — 1 / 27 · Осталось — 26').waitFor()
 await panel.getByText(/Пик входа .*13:00–13:15/).waitFor()
 const summaryFile=page.waitForEvent('download')
 await click('Сводка CSV')
 const summaryCsv=await readFile(await (await summaryFile).path(),'utf8')
 assert.ok(summaryCsv.includes('13:00–13:15')&&!summaryCsv.includes('Анна')&&!summaryCsv.includes('R123'))
 await page.clock.install()
 await panel.getByLabel('Обновлять каждую минуту').check()
 const tick=page.waitForResponse(r=>r.url().endsWith('/rpc/participant_list')&&r.request().method()==='POST',{timeout:5000})
 await page.clock.fastForward(61000)
 await tick
 await panel.getByLabel('Все категории участников').selectOption('free')
 await panel.getByText('Отмечено — 0 / 0 · Осталось — 0').waitFor()
 await panel.getByLabel('Все категории участников').selectOption('')
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await panel.getByText('Сводка по входу',{exact:true}).click()
 await panel.getByRole('button',{name:'Далее',exact:true}).click()
 await panel.getByText('Гость 25',{exact:true}).waitFor()
 await panel.getByLabel('Поиск участников').fill('R123')
 await click('История заказов и входов')
 await panel.getByText('История — 2 · Отметок входа — 1').waitFor()
 await click('← К результатам')
 await panel.getByText('Записей — 1 · Отметок входа — 1').waitFor()
 await click('Сбросить фильтры')
 await panel.getByLabel('Все отметки входа').selectOption('unknown')
 await panel.getByText('#anon123').waitFor()
 await panel.getByLabel('Все отметки входа').selectOption('')
 await panel.getByLabel('Все категории участников').selectOption('guest')
 const downloadList=page.waitForEvent('download')
 await click('Список CSV')
 const listCsv=await readFile(await (await downloadList).path(),'utf8')
 assert.equal(listCsv.split('\r\n').length,27)
 assert.ok(listCsv.includes(" '=TEST".trim())&&listCsv.includes('Гость 25')&&!listCsv.includes('Анна'))
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await page.getByRole('button',{name:/Покупатели и гости/}).click()
 await page.getByLabel('Промокод',{exact:true}).fill('jet10')
 await page.getByLabel('Размер скидки').fill('101')
 await click('Сохранить промокод')
 assert.equal(calls.length,0)
 await page.getByLabel('Размер скидки').fill('10')
 await click('Сохранить промокод')
 await page.getByText('JET10 · 10 %').waitFor()
 await click('Условия и статистика')
 await page.getByText(/Сумма скидок — 400/).waitFor()
 await page.getByLabel('Общий лимит').fill('7')
 await click('Сохранить условия')
 await page.getByText('Условия сохранены.').waitFor()
 await click('Свернуть')
 await click('Включить код')
 await click('Отключить код')
 await click('Отчёт по промокодам')
 await page.getByText(/Кодов — 2 .*Скидки, ₽ — 420/).waitFor()
 const csv=async()=>{
  const ready=page.waitForEvent('download')
  await click('Скачать CSV')
  return readFile(await (await ready).path(),'utf8')
 }
 const all=await csv()
 assert.ok(all.includes("'-TEST")&&!all.includes('private'))
 await page.getByLabel('Статус кода').selectOption('on')
 const filtered=await csv()
 assert.ok(filtered.includes('JET10')&&!filtered.includes('-TEST'))
 assert.equal(filtered.split('\r\n').length,2)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await click('Скрыть отчёт')
 await click('Список гостей')
 await page.getByLabel('Имя гостя').fill('Тестовый гость')
 await click('Добавить гостя')
 const row=page.getByText('Тестовый гость',{exact:true})
 await row.waitFor()
 await page.getByLabel('Поиск (1)').fill('zzz')
 await row.waitFor({state:'hidden'})
 await page.getByLabel('Поиск (1)').fill('')
 page.once('dialog',d=>d.accept())
 await click('Удалить')
 await row.waitFor({state:'hidden'})
 assert.deepEqual(calls.map(r=>r.kind),['percent','guest'])
 await page.getByLabel('Имя гостя').fill('Гость QR')
 await click('Добавить гостя')
 await click('Получить QR')
 const href=await page.getByText('Скачать приглашение').getAttribute('href')
 const png={name:'pass.png',mimeType:'image/png',buffer:Buffer.from(href.split(',')[1],'base64')}
 const scan=page.getByLabel('Проверить QR по фото')
 await scan.setInputFiles(png)
 await page.getByText('Код действителен.',{exact:false}).waitFor()
 assert.ok(!calls[2].admitted_at)
 await click('Подтвердить вход')
 await page.getByText('Вход отмечен').waitFor()
 await scan.setInputFiles(png)
 await page.getByText('Повторный вход запрещён.',{exact:false}).waitFor()
 await page.getByRole('button',{name:'Переключить на тоҷикӣ'}).click()
 await page.getByText('Рӯйхати меҳмонон',{exact:true}).waitFor()
 assert.deepEqual(errors,[])
 assert.deepEqual(writes,[])
 console.log('PASS promo validation, add, guest search and removal, QR roundtrip, duplicate, TJ')
}finally{await browser.close()}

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
  if(url.pathname.startsWith('/storage/v1/object/event-covers/')&&method==='POST'){
    uploads.push(url.pathname)
    return send({Key:url.pathname})
  }
  if(url.pathname.endsWith('/rpc/approve_tier_plan')){
    calls.push(req.postDataJSON())
    return send(true)
  }
  if(uid===admin && url.pathname.endsWith('/rpc/admin_platform_stats'))return send({top_events:[]})
  if(uid===admin && url.pathname.endsWith('/rpc/admin_pro'))return send({home:{},log:[],people:[]})
  if(uid===admin && url.pathname.endsWith('/rpc/workspace_analytics'))return send({events:[],daily:[]})
  if(url.pathname==='/rest/v1/events'){
    if(uid===admin && method==='GET')return send([{...event,moderation_revision:1,status:'pending_review',ticket_tiers:[]}])
    if(method==='POST'){
      if(Array.isArray(req.postDataJSON())){
        const batch=req.postDataJSON()
        calls.push(batch)
        return send(batch.map(r=>({id:r.slug})))
      }
      event={...req.postDataJSON(),id}
      calls.push(event)
      return send(event)
    }
    if(method==='PATCH'){
      calls.push(req.postDataJSON())
      return send([{id}])
    }
    if(method==='GET')return send([{...event,ticket_tiers:[{id:tier,name:'Вход',price:2000,capacity:limit,sold}]}])
  }
  if(url.pathname==='/rest/v1/rpc/organizer_capacity'){
    const body=req.postDataJSON()
    calls.push(body)
    if(result==='saved')limit=body.new_limit
    return send(result)
  }
  if(method!=='GET')writes.push(url.pathname)
  return send([])
 })
 return page
}
const id='10000000-0000-4000-8000-000000000011',tier='10000000-0000-4000-8000-000000000012',uploads=[]
let event,limit=40,sold=0,result='saved'
try{
 const page=await setup(org)
 page.setDefaultTimeout(30000)
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 const see=text=>page.getByText(text).first().waitFor()
 const fill=(key,value)=>page.locator('[name="'+key+'"]').fill(value)
 const create=host+'/organizer/events/new',edit=host+'/organizer/events/'+id+'/edit'
 for(const publish of [false,true]){
   await page.goto(create)
   const action=publish?'Отправить на модерацию':'Сохранить черновик'
   await fill('title','Тестовая встреча')
   await fill('date','31.02.2035')
   await click(action)
   await see('Укажите существующую дату')
   await fill('date','20.10.2035')
   await fill('time','19:30')
   await fill('city','Москва')
   await fill('venue','Зал')
   if(publish){
     for(const [i,name] of ['Стандарт','VIP'].entries()){
       await click('Добавить тариф')
       for(const [label,value] of [['Название тарифа',name],['Цена, ₽',i?'3500':'1500'],['Количество мест',i?'10':'30']])
         await page.getByLabel(label,{exact:true}).nth(i).fill(value)
     }
     await see('Всего мест · 40')
     await page.getByLabel('Старт продаж, МСК').first().fill('2035-10-12T10:00')
     const end=page.getByLabel('Конец продаж, МСК').first()
     await end.fill('2035-10-10T12:00')
     await click(action)
     await see('Начало продаж должно быть раньше окончания')
     assert.equal(calls.length,1)
     await end.fill('2035-10-20T19:00')
     const file=page.locator('#event-cover-file')
     await file.setInputFiles({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from('bad')})
     await see('Поддерживаются только')
     await file.setInputFiles({name:'large.png',mimeType:'image/png',buffer:Buffer.alloc(6*1024*1024)})
     await see('Файл больше')
     assert.equal(uploads.length,0)
     await file.setInputFiles({name:'valid.png',mimeType:'image/png',buffer:await page.screenshot()})
   }
   await click(action)
   await see(publish?'Афиша отправлена':'Черновик сохранён')
   assert.equal(event.status,'draft')
   assert.equal(event.organizer_id,org)
   assert.equal(event.event_date,'2035-10-20')
   assert.equal(calls.length,publish?3:1)
 }
 assert.deepEqual(event.tier_plan.map(t=>[t.name,t.price,t.capacity]),[['Стандарт','1500','30'],['VIP','3500','10']])
 assert.equal(event.tier_plan[0].end,'2035-10-20T19:00')
 assert.equal(uploads.length,1)

 assert.ok(event.cover_image_url.endsWith(uploads[0].split('/object/')[1]))
 assert.deepEqual(calls.at(-1),{status:'pending_review'})
 const editor=await setup(admin,1280)
 editor.setDefaultTimeout(20000)
 await editor.goto(host+'/admin')
 await editor.getByText('VIP · 3500 ₽ · 10 мест',{exact:false}).first().waitFor()
 await editor.getByRole('button',{name:'Утвердить тарифы и опубликовать'}).click()
 await editor.getByText('Афиша опубликована. Продажи по-прежнему закрыты.').waitFor()
 assert.deepEqual(calls.at(-1),{event_arg:id,revision_arg:1})
 await editor.close()
 const copy=await setup(org,320)
 await copy.goto(create+'?copy='+id)
 await copy.getByText('Копия события',{exact:true}).waitFor()
 assert.equal(await copy.locator('[name=title]').inputValue(),event.title)
 assert.equal(await copy.locator('[name=date]').inputValue(),'')
 assert.equal(await copy.getByLabel('Старт продаж, МСК').first().inputValue(),'')
 await copy.locator('[name=date]').fill('27.12.2035')
 await copy.getByLabel('Количество событий').selectOption('3')
 await copy.getByText('10.01.2036',{exact:true}).waitFor()
 await copy.getByLabel('Старт продаж, МСК').first().fill('2035-12-24T11:00')
 await copy.getByLabel('Публикация после одобрения, МСК').fill('2035-12-28T11:00')
 await copy.getByRole('button',{name:'Отправить на модерацию'}).click()
 await copy.getByText(/Выберите будущее время/).waitFor()
 await copy.getByLabel('Публикация после одобрения, МСК').fill('2035-12-23T09:00')
 await copy.getByRole('slider').fill('100')
 assert.match(await copy.locator('output').last().innerText(),/240.000/)
 assert.equal(await copy.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await copy.getByRole('button',{name:'Отправить на модерацию'}).click()
 await copy.getByText(/Событий создано/).waitFor()
 const batch=calls.at(-1)
 assert.deepEqual(batch.map(x=>x.event_date),['2035-12-27','2036-01-03','2036-01-10'])
 assert.ok(batch.every(x=>x.status==='pending_review'&&x.slug!==event.slug&&x.cover_image_url===event.cover_image_url))
 assert.equal(new Set(batch.map(x=>x.slug)).size,3)
 assert.equal(batch[2].publish_at,'2036-01-06T09:00:00+03:00')
 assert.equal(batch[2].tier_plan[0].start,'2036-01-07T11:00')
 await copy.close()
 console.log('PASS copies, series, Moscow schedule, forecast, year boundary')
 event.tier_plan=[]
 console.log('PASS draft, invalid date, file type and size, PNG upload, moderation')
 await page.goto(edit)
 const qty=page.getByLabel('Количество билетов',{exact:true})
 const save=page.getByRole('button',{name:'Сохранить количество'})
 await qty.waitFor()
 assert.equal(await qty.inputValue(),'40')
 for(const value of ['40','0','-1','1.5','1000001','']){
   await qty.fill(value)
   assert.ok(await save.isDisabled())
 }
 await qty.fill('50')
 await save.click()
 await see('Количество билетов сохранено')
 assert.deepEqual(calls.at(-1),{tier_id_arg:tier,previous_limit:40,new_limit:50})
 await page.reload()
 await qty.waitFor()
 assert.equal(await qty.inputValue(),'50')
 for(const [code,message] of [['stale','Лимит уже изменён'],['locked','Есть заказы'],['minimum','Количество меньше']]){
   result=code
   await qty.fill('1')
   await save.click()
   await see(message)
   assert.equal(calls.at(-1).previous_limit,50)
 }
 sold=1
 await page.reload()
 await see('После начала продаж')
 assert.equal(await qty.count(),0)
 sold=0
 await page.reload()
 await page.getByPlaceholder("2000",{exact:true}).fill("2400")
 await click("Отправить на модерацию")
 await see("Афиша отправлена")
 assert.deepEqual(calls.at(-2).price_requests,[{id:tier,previous:2000,price:2400}])
 assert.deepEqual(writes,[])
 assert.deepEqual(errors,[])
 console.log('PASS capacity, persistence, invalid values, stale, locked, minimum, sold')
}finally{await browser.close()}

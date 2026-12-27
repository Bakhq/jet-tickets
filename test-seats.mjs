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
  if(url.pathname.endsWith('/rpc/record_event_view'))return send(null)
  if(url.pathname==='/rest/v1/events'){
    if(!uid&&method==='GET')return send([{...event,status:'active',ticket_tiers:event.tier_plan.map((r,i)=>({...r,id:String(i),price:Number(r.price),capacity:Number(r.capacity),sold:0,sort_order:i}))}])
    if(uid===admin && method==='GET')return send([{...event,moderation_revision:1,status:'pending_review',ticket_tiers:[]}])
    if(method==='POST'){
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
     await page.getByLabel('Показать схему зала').check()
     await page.getByLabel('Мест в ряду',{exact:true}).selectOption('8')
     await page.getByLabel('Центральный проход').uncheck()
     const preview=page.getByRole('region',{name:'Схема зала'})
     assert.equal(await preview.locator('[aria-pressed]').count(),40)
     assert.equal(await preview.getByRole('button',{name:/Ряд 4 · место 7/}).count(),0)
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
 assert.equal(event.seat_columns,8)
 assert.equal(event.seat_aisle,false)
 const editor=await setup(admin,1280)
 editor.setDefaultTimeout(20000)
 await editor.goto(host+'/admin')
 await editor.getByText('VIP · 3500 ₽ · 10 мест',{exact:false}).first().waitFor()
 await editor.getByRole('region',{name:'Схема зала'}).waitFor()
 await editor.getByRole('button',{name:'Утвердить тарифы и опубликовать'}).click()
 await editor.getByText('Афиша опубликована. Продажи по-прежнему закрыты.').waitFor()
 assert.deepEqual(calls.at(-1),{event_arg:id,revision_arg:1})
 await editor.close()

 const guest=await setup(null,320)
 guest.setDefaultTimeout(15000)
 await guest.goto(host+'/events/'+event.slug)
 const map=guest.getByRole('region',{name:'Схема зала'})
 await map.waitFor()
 const seat=n=>map.getByRole('button',{name:new RegExp('Ряд '+n+' · место 1 ·')})
 await seat(1).click()
 await seat(5).click()
 const total=async()=> (await map.getByRole('status').innerText()).replace(/\s/g,'')
 assert.equal(await total(),'Выбрано·2·5000₽')
 await seat(1).click()
 assert.equal(await total(),'Выбрано·1·3500₽')
 await guest.getByLabel('Переключить на тоҷикӣ').click()
 const tj=guest.getByRole('region',{name:'Нақшаи толор'})
 await tj.getByText('Тоза кардан').click()
 assert.equal(await tj.locator('[aria-pressed=true]').count(),0)
 assert.ok(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(writes,[])
 assert.deepEqual(errors,[])
 console.log('PASS preview, approval, 40 seats, partial row, cost, deselect, TJ, 320px')
}finally{await browser.close()}

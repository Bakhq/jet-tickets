import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4188'
const org='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',buyer='10000000-0000-4000-8000-000000000003'
const events=[{id:'10000000-0000-4000-8000-000000000011',slug:'concert',title:'Квартирник',city:'Москва',event_date:'2027-05-02',status:'active',views:12,favorites:3,registrations:2},{id:'10000000-0000-4000-8000-000000000012',slug:'evening',title:'Творческий вечер',city:'Санкт-Петербург',event_date:'2027-05-03',status:'rejected',moderation_note:'Уточните место',views:4,favorites:1,registrations:0},{id:'10000000-0000-4000-8000-000000000013',slug:'foreign',title:'Другая афиша',city:'Москва',event_date:'2027-06-03',status:'pending_review',views:6,favorites:0,registrations:0}]
const calls=[],writes=[],errors=[]
let fail=false
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
async function setup(uid,width=390){
 let profileAttempts=0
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
  if(url.pathname.endsWith('/profiles')&&uid===admin&&!profileAttempts++)return send({message:'Temporary error'},400)
  if(url.pathname.endsWith('/profiles'))return send([{id:uid,role:uid===buyer?'customer':'organizer',is_admin:uid===admin}])
  if(url.pathname.endsWith('/auth/v1/user'))return send(user)
  if(url.pathname.endsWith('/organizer_public_profiles'))return send([{organizer_id:org,published:true,display_name:'Studio'}])
  if(url.pathname.endsWith("/rpc/notification_center"))return send({events:[{id:org,title:"Концерт",revision:2,kind:"change",hours:2,schedule:{venue:"Зал Б"},previous:{venue:"Зал А"}}],cards:[{id:org,title:"Studio",points:150}]})
  if(url.pathname.endsWith('/rpc/loyalty')){
   const {op,args}=req.postDataJSON()
   const rules={silver:200,gold:500,silver_pct:5,gold_pct:10,enabled:true}
   if(op==='save')assert.equal(args.gold_pct,'12')
   if(op==='join')assert.equal(args.ref,admin)
   if(op==='owners')return send([{id:org,name:'Studio'}])
   return send(op==='join'?{...rules,points:200,pct:5,visits:2,friends:0,code:buyer}:rules)
  }
  if(url.pathname.endsWith('/rpc/audience_crm')){
   const {op,args}=req.postDataJSON()
   if(op==='agree')member={...args,id:'guest',organizer:'Studio',history:[1,2].map(n=>({title:'Концерт '+n,kind:'checkin',day:'2026-01-0'+n})),sent:[],events:[]}
   if(op==='leave')member=null
   if(op==='invite'){member.sent=[args.event];member.events=[event]}
   const people=member?[member]:[]
   return send(op==='mine'?people:['list','export'].includes(op)?{members:people,events:[event]}:true)
  }
  // AdminPro loads its read-only overview via POST. Keep mutations in writes.
  if(uid===admin && method==='POST' && url.pathname==='/rest/v1/rpc/admin_pro' && req.postDataJSON().op==='overview'){
    assert.deepEqual(req.postDataJSON(),{op:'overview',args:{}})
    return send({home:{},log:[],people:[]})
  }
  if(url.pathname.endsWith('/rpc/admin_platform_stats'))return send({top_events:[]})
  if(url.pathname.endsWith('/rpc/sales_report'))return send({start:'2026-12-15',end:'2026-12-21',daily:[{day:'2026-12-21',event_id:events[0].id,orders:1,checked:1,revenue:4000}],tiers:[{day:'2026-12-21',event_id:events[0].id,name:'=VIP',qty:2}],guests:[{event_id:events[0].id,issued:3,admitted:2}]})
  if(url.pathname.endsWith('/rpc/workspace_analytics')){
    const args=req.postDataJSON();calls.push({uid,...args});if(fail)return send({message:'Unavailable'},503)
    assert.equal(args.p_admin,uid===admin);const rows=uid===admin?events:events.slice(0,2)
    const start=new Date('2026-12-21T00:00:00Z');start.setUTCDate(start.getUTCDate()-args.p_days+1)
    return send({days:args.p_days,start:start.toISOString().slice(0,10),end:'2026-12-21',events:rows,daily:rows.map(e=>({event_id:e.id,day:'2026-12-21',views:e.views}))})
  }
  if(url.pathname.endsWith('/events'))return send(uid===admin?[{...events[2],moderation_revision:1,description:'Описание'}]:[])
  if(method!=='GET')writes.push(url.pathname)
  return send([])
 })
 return page
}
let member=null
const event={id:events[0].id,slug:'concert',title:'Квартирник',day:'2027-05-02'}
try{
 const visitor=await setup(buyer)
 await visitor.goto(host+'/organizers/'+org+'?friend='+admin)
 await visitor.getByText('Проверить программу').click()
 await visitor.getByText('Вступить по приглашению').click()
 await visitor.getByText('Серебро · 200 баллов').waitFor()
 assert.equal(await visitor.getByLabel('Ссылка для друга').inputValue(),'https://jetona.ru/organizers/'+org+'?friend='+buyer)
 assert.equal(await visitor.getByAltText('QR-код приглашения друга').evaluate(el=>el.naturalWidth),1200)
 assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await visitor.getByText('Настроить согласие').click()
 await visitor.getByLabel('Псевдоним для организатора').fill('Луна')
 await visitor.getByLabel(/Разрешаю этому/).check()
 await visitor.getByLabel(/Получать приглашения/).check()
 await visitor.getByLabel(/Разрешаю выгружать/).check()
 await visitor.getByText('Сохранить согласие').click()
 await visitor.getByText('Настройки сохранены.').waitFor()
 const owner=await setup(org)
 await owner.goto(host+'/organizer/analytics')
 await owner.getByText('Настроить программу').click()
 await owner.getByLabel('Скидка золота, %').fill('12')
 await owner.getByText('Сохранить правила').click()
 await owner.getByText('Правила сохранены.').waitFor()
 await owner.getByText('Открыть базу гостей').click()
 await owner.getByLabel('Группа гостей').selectOption('1')
 await owner.getByText('Луна',{exact:true}).waitFor()
 await owner.getByLabel('Событие для личного приглашения').selectOption(event.id)
 await owner.getByText('Пригласить',{exact:true}).click()
 await owner.getByText('Уже приглашён').waitFor()
 assert.ok(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 const [file]=await Promise.all([owner.waitForEvent('download'),owner.getByText('Excel · только с согласия').click()])
 assert.equal(file.suggestedFilename(),'Jetuna-guests.xlsx')
 if(process.env.REPORT_TEST_PATH)await file.saveAs('/tmp/guests19.xlsx')
 await visitor.goto(host+'/account?section=notifications')
 const inbox=visitor.getByRole("region",{name:"События и баллы"})
 await inbox.getByText("Было · Зал А").waitFor()
 await inbox.getByText("Начислено баллов · +150").waitFor()
 await inbox.getByText("Настроить уведомления").click()
 await inbox.getByLabel("За два часа").uncheck()
 await inbox.getByText("Прочитать все события и баллы").click()
 await visitor.reload()
 await inbox.getByText("Прочитано",{exact:true}).waitFor()
 assert.equal(await inbox.getByText(/Начислено баллов|До начала не больше/).count(),0)
 await visitor.getByText('Открыть приглашения').click()
 await visitor.getByText(/Вас приглашают · Квартирник/).waitFor()
 await visitor.getByText('Отозвать согласие').click()
 await visitor.getByText('Согласие отозвано.').waitFor()
 await owner.getByText('Обновить базу').click()
 await owner.getByText('Пока никто не дал согласие.').waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS consent, segments, mobile, Excel, inbox and revocation')
}finally{await browser.close()}

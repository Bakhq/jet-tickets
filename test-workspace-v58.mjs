import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4188'
const org='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',buyer='10000000-0000-4000-8000-000000000003'
const events=[{id:'10000000-0000-4000-8000-000000000011',slug:'concert',title:'Квартирник',city:'Москва',event_date:'2027-05-02',status:'active',views:12,favorites:3,registrations:2},{id:'10000000-0000-4000-8000-000000000012',slug:'evening',title:'Творческий вечер',city:'Санкт-Петербург',event_date:'2027-05-03',status:'rejected',moderation_note:'Уточните место',views:4,favorites:1,registrations:0},{id:'10000000-0000-4000-8000-000000000013',slug:'foreign',title:'Другая афиша',city:'Москва',event_date:'2027-06-03',status:'pending_review',views:6,favorites:0,registrations:0}]
const calls=[],writes=[],errors=[]
let fail=false,stage='open'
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
  if(url.pathname.endsWith('/rpc/admin_safety')){
    assert.equal(uid,admin)
    const {op,args}=req.postDataJSON()
    if(op==='health')return send({time:new Date().toISOString(),rls:true,orders:true,moderation:true,scheduler:true,late:0,reports:1,users:5,organizers:1,scheduled:0})
    if(op==='decide'){
      assert.equal(args.previous,stage)
      stage=args.state
      return send({saved:true})
    }
    return send({counts:{[stage]:1},rows:args.state===stage?[{id:org,title:'Показ',category:'details',body:'Неверное место',state:stage,created_at:new Date().toISOString()}]:[]})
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
try{
 const guest=await setup();await guest.goto(host+'/organizer/analytics');await guest.waitForURL('**/auth');assert.equal(calls.length,0)
 const customer=await setup(buyer);await customer.goto(host+'/organizer/analytics');await customer.waitForURL(host+'/');assert.equal(calls.length,0)
 const owner=await setup(org);await owner.goto(host+'/organizer/analytics');const section=owner.getByRole('region',{name:'Аналитика мероприятий'});await section.getByText('Квартирник',{exact:true}).waitFor();assert.equal(await section.getByText('Другая афиша',{exact:true}).count(),0)
 assert.equal(await section.locator('.workspace-metrics strong').allTextContents().then(x=>x.join(',')),'16,4,2')
 await section.getByRole('button',{name:'7 дней'}).click();await section.getByText('Квартирник',{exact:true}).waitFor();assert.equal(calls.at(-1).p_days,7);assert.equal(await section.locator('.workspace-bars>div').count(),7)
 await section.getByLabel('Мероприятие',{exact:true}).selectOption(events[0].id);assert.deepEqual(await section.locator('.workspace-metrics strong').allTextContents(),['12','3','2'])
 await section.getByLabel('Мероприятие',{exact:true}).selectOption('');await section.getByLabel('Статус',{exact:true}).selectOption('rejected');await section.getByText('Причина: Уточните место').waitFor();assert.equal(await section.locator('tbody tr').count(),1)
 await section.getByLabel('Поиск',{exact:true}).fill('несуществующее');await section.getByText('Нет афиш по выбранным фильтрам.').waitFor()
 await section.getByText("Открыть отчёт").click()
 const report=section.getByRole("region",{name:"Продажи и посещаемость"})
 await report.getByText("=VIP").waitFor()
 await report.getByText(/Гости за всё время · 2 из 3/).waitFor()
 const [file]=await Promise.all([owner.waitForEvent("download"),report.getByText("Скачать Excel").click()])
 assert.equal(file.suggestedFilename(),"Jetuna-2026-12-15-2026-12-21.xlsx")
 if(process.env.REPORT_TEST_PATH)await file.saveAs(process.env.REPORT_TEST_PATH)
 assert.equal(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 fail=true;await section.getByRole('button',{name:'90 дней'}).click();await section.getByRole('alert').waitFor();fail=false;await section.getByRole('button',{name:'Повторить'}).click();await section.getByText('Нет афиш по выбранным фильтрам.').waitFor()
 const editor=await setup(admin,1280);await editor.goto(host+'/admin');await editor.getByRole('button',{name:'Повторить попытку'}).click();const a=editor.getByRole('region',{name:'Аналитика мероприятий'});await a.getByText('Другая афиша',{exact:true}).waitFor();assert.deepEqual(await a.locator('.workspace-metrics strong').allTextContents(),['22','4','2']);assert.equal(calls.at(-1).p_admin,true)
 const panel=editor.getByRole('region',{name:'Администрирование',exact:true})
 await panel.getByText('Сервисы',{exact:true}).click()
 await panel.getByText('Модерация включена').waitFor()
 await panel.getByText('Жалобы',{exact:true}).click()
 await panel.getByText('Взять в работу').click()
 await panel.getByText('В этой очереди жалоб нет.').waitFor()
 await panel.getByLabel('Статус жалобы').selectOption('review')
 await panel.getByLabel('Обоснование решения').fill('Адрес уточнён')
 await panel.getByText('Отметить решённой').click()
 await panel.getByText('В этой очереди жалоб нет.').waitFor()
 assert.equal(stage,'resolved')
 await editor.getByLabel('Поиск по заявкам').fill('нет совпадений');await editor.getByText('Нет заявок по поиску').waitFor();await editor.getByLabel('Поиск по заявкам').fill('Другая');await editor.getByRole('button',{name:'Одобрить и опубликовать'}).waitFor()
 await editor.screenshot({path:'/tmp/jet58-admin.png',fullPage:true});await owner.screenshot({path:'/tmp/jet58-organizer.png',fullPage:true})
 const decisions=[]
 const approve=editor.getByRole('button',{name:'Одобрить и опубликовать',exact:true})
 // Intercept only synthetic event decisions. No change reaches Supabase.
 await editor.route('https://jetuna-test.invalid/rest/v1/events?*',async route=>{
   const request=route.request()
   if(request.method()!=='PATCH')return route.fallback()
   const params=new URL(request.url()).searchParams
   decisions.push({id:params.get('id'),status:params.get('status'),revision:params.get('moderation_revision'),body:request.postDataJSON()})
   return route.fulfill({headers:{'access-control-allow-origin':'*'},json:[{id:events[2].id}]})
 })
 await editor.getByRole('button',{name:'Отклонить',exact:true}).click()
 const submit=editor.getByRole('button',{name:'Отправить на доработку',exact:true})
 assert.ok(await submit.isDisabled())
 await editor.getByLabel('Причина отклонения').fill('  Уточните адрес  ')
 await submit.click()
 await editor.getByText('Афиша возвращена организатору.',{exact:true}).waitFor()
 // Start from a fresh pending fixture for the independent approval case.
 await editor.reload()
 await approve.click()
 await editor.getByText('Афиша опубликована. Продажи по-прежнему закрыты.',{exact:true}).waitFor()
 const scope={id:'eq.'+events[2].id,status:'eq.pending_review',revision:'eq.1'}
 assert.deepEqual(decisions,[
   {...scope,body:{status:'rejected',moderation_note:'Уточните адрес'}},
   {...scope,body:{status:'active',moderation_note:''}}
 ])
 console.log('PASS simulated rejection and approval, revision and pending status checked')
 await owner.goto(host+'/checkout');await owner.getByRole('heading',{name:'Оформление временно недоступно'}).waitFor();assert.deepEqual(writes,[]);assert.deepEqual(errors,[])
 console.log('PASS guest/buyer route guards, organizer and admin analytics, periods, event filter, status, search, empty/error/retry, mobile width, moderation search, checkout locked, no writes')
}finally{await browser.close()}

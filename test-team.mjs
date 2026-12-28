import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4188'
const org='10000000-0000-4000-8000-000000000001',admin='10000000-0000-4000-8000-000000000002',buyer='10000000-0000-4000-8000-000000000003'
const calls=[],writes=[],errors=[]
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
async function setup(uid,width=390){
 let orderAttempts=0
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
  if(url.pathname.endsWith('/rpc/my_ticket_holds'))return send([])
  if(url.pathname.endsWith('/orders')){
   if(!orderAttempts++)return send({message:'Temporary error'},400)
   return send([])
  }
  if(url.pathname.endsWith('/rpc/team_workspace')){
   const {op,args}=req.postDataJSON()
   const duty=uid===org?'owner':assigned
   if(op==='events')return send([{id:org,title:'Встреча',day:'2035-10-10',duty}])
   assert.equal(args.event,org)
   if(op==='summary')return send({duty,...(duty==='owner'?{members:assigned?[{id:buyer,name:'Сотрудник',duty:assigned}]:[],log:[]}:{}),...(duty==='gate'?{}:{guests:10,admitted:4})})
   assert.equal(uid,org)
   assert.equal(args.member,buyer)
   calls.push(op)
   assigned=op==='assign'?args.duty:null
   return send(true)
  }
  if(method!=='GET'&&method!=='HEAD')writes.push(url.pathname)
  return send([])
 })
 page.setDefaultTimeout(20000)
 await page.goto(host+(uid===buyer?'/organizer/scan':'/account?section=team'))
 await page.getByLabel('Мероприятие',{exact:true}).selectOption(org)
 return page
}
let assigned=null
try{
 const owner=await setup(org)
 owner.on('dialog',d=>d.accept())
 await owner.getByLabel('ID сотрудника').fill(buyer)
 await owner.getByRole('button',{name:'Сохранить роль'}).click()
 await owner.getByText('Сотрудник · Контролёр').waitFor()
 const staff=await setup(buyer)
 await staff.getByLabel('Проверить QR по фото').waitFor()
 assert.equal(await staff.getByLabel('ID сотрудника').count(),0)
 assert.equal(await staff.getByText('В списке гостей',{exact:false}).count(),0)
 await owner.getByLabel('ID сотрудника').fill(buyer)
 await owner.getByLabel('Роль',{exact:true}).selectOption('manager')
 await owner.getByRole('button',{name:'Сохранить роль'}).click()
 await owner.getByText('Сотрудник · Менеджер').waitFor()
 const manager=await setup(buyer)
 await manager.getByText('Прошли · 4').waitFor()
 assert.equal(await manager.getByLabel('Проверить QR по фото').count(),0)
 await owner.getByText('Отозвать доступ',{exact:true}).click()
 await owner.getByText('Сотрудник · Менеджер').waitFor({state:'hidden'})
 await staff.goto(host+'/account?section=tickets')
 await staff.getByText('Не удалось загрузить билеты.').waitFor()
 await staff.getByRole('button',{name:'Повторить попытку'}).click()
 await staff.getByText('Предстоящих билетов для входа пока нет.').waitFor()
 await owner.goto(host+'/organizer')
 await owner.getByRole('button',{name:'Повторить загрузку заявок'}).click()
 await owner.getByText('Не удалось загрузить заявки на возврат.',{exact:false}).waitFor({state:'hidden'})
 assert.equal(await owner.getByRole('link',{name:'Настройки аккаунта'}).first().getAttribute('href'),'/account?section=profile')
 assert.deepEqual(calls,['assign','assign','remove'])
 assert.deepEqual(errors,[])
 assert.deepEqual(writes,[])
 console.log('PASS assignment, gate, manager, revocation')
}finally{await browser.close()}

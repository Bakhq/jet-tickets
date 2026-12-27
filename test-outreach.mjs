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
  if(url.pathname.endsWith('/organizer_event_summary'))return send([{event_id:org,title:'Встреча',status:'draft',event_date:'2035-10-10',capacity:0,sold:0,revenue:0}])
  if(url.pathname.endsWith('/event_outreach_drafts')){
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
 page.setDefaultTimeout(12000)
 await page.goto(host+'/organizer')
 await page.getByText('Промокоды и приглашённые гости').click()
 await page.getByLabel('Выберите событие').selectOption(org)
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 await page.getByLabel('Промокод',{exact:true}).fill('jet10')
 await page.getByLabel('Размер скидки').fill('101')
 await click('Сохранить промокод')
 assert.equal(calls.length,0)
 await page.getByLabel('Размер скидки').fill('10')
 await click('Сохранить промокод')
 await page.getByText('JET10 · 10 %').waitFor()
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
 assert.deepEqual(errors,[])
 assert.deepEqual(writes,[])
 console.log('PASS promo validation, add, guest search and removal')
}finally{await browser.close()}

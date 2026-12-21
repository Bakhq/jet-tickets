import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4179'
const uid='10000000-0000-4000-8000-000000000001'
const user={id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false}
const token=[{alg:'HS256',typ:'JWT'},{sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.signature'
const session={access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user}
const writes=[],errors=[]
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
async function setup(signed=false){
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
 if(signed)await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),session)
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname.startsWith('/auth/v1/')){
   if(method!=='GET')writes.push({path:url.pathname,data:req.postDataJSON(),redirect:url.searchParams.get('redirect_to')})
   if(url.pathname.endsWith('/user'))return send(user)
   if(url.pathname.endsWith('/signup'))return send({...user,identities:[]})
   if(url.pathname.endsWith('/recover')||url.pathname.endsWith('/resend'))return send({})
   return send({code:'invalid_credentials',message:'Invalid login credentials'},400)
  }
  if(url.pathname.endsWith('/profiles'))return send([{id:uid,role:'organizer',is_admin:false}])
  if(url.pathname.endsWith('/organizer_event_summary'))return send([{event_id:'one',organizer_id:uid,title:'Первая афиша',event_date:'2027-05-02',status:'pending_review',sold:0,capacity:0,revenue:0},{event_id:'two',organizer_id:uid,title:'Вторая афиша',event_date:'2027-05-03',status:'rejected',sold:0,capacity:0,revenue:0}])
  return send([])
 })
 return page
}
try{
 const p=await setup()
 await p.goto(host+'/auth')
 await p.getByRole('button',{name:'Не пришло письмо подтверждения?'}).click()
 await p.getByLabel('Email').fill(user.email)
 await p.getByRole('button',{name:'Запросить письмо'}).click()
 await p.getByRole('status').waitFor()
 assert.equal(writes.at(-1).path,'/auth/v1/resend')
 assert.equal(writes.at(-1).data.type,'signup')
 await p.getByRole('button',{name:'Назад ко входу',exact:false}).click()
 await p.getByRole('button',{name:'Забыли пароль?'}).click()
 await p.getByLabel('Email').fill(user.email)
 await p.getByRole('button',{name:'Отправить ссылку'}).click()
 await p.getByRole('status').waitFor()
 assert.equal(writes.at(-1).path,'/auth/v1/recover')
 assert.equal(writes.at(-1).redirect,host+'/auth/reset')
 await p.getByRole('button',{name:'Назад ко входу',exact:false}).click()
 await p.getByRole('button',{name:'Регистрация',exact:true}).click()
 await p.getByLabel('Имя',{exact:true}).fill('Тест')
 await p.getByLabel('Email').fill(user.email)
 await p.getByLabel('Пароль',{exact:true}).fill('long-test-password')
 await p.getByLabel('Повторите пароль').fill('different-password')
 await p.locator('input[name=terms]').check()
 await p.getByRole('button',{name:'Зарегистрироваться',exact:true}).click()
 await p.getByRole('alert').getByText('Пароли не совпадают.').waitFor()
 await p.getByLabel('Повторите пароль').fill('long-test-password')
 await p.getByRole('button',{name:'Зарегистрироваться',exact:true}).click()
 await p.getByRole('status').waitFor()
 assert.equal(writes.at(-1).path,'/auth/v1/signup')
 assert.equal(writes.at(-1).redirect,host+'/auth')
 const signed=await setup(true);await signed.goto(host+'/auth/reset');await signed.getByText('Ссылка недействительна или уже использована', {exact:false}).waitFor();assert.equal(await signed.getByRole('button',{name:'Сохранить пароль'}).count(),0)
 const recovery=await setup();await recovery.goto(host+'/auth/reset#access_token='+token+'&refresh_token=mock-refresh&expires_in=3600&token_type=bearer&type=recovery')
 await recovery.getByLabel('Новый пароль').fill('another-test-password')
 await recovery.getByLabel('Повторите пароль').fill('another-test-password')
 await recovery.getByRole('button',{name:'Сохранить пароль'}).click()
 await recovery.getByText('Пароль изменён.',{exact:true}).waitFor()
 assert.equal(writes.at(-1).path,'/auth/v1/user')
 await signed.goto(host+'/organizer');await signed.getByText('Первая афиша',{exact:false}).filter({visible:true}).first().waitFor()
 await signed.getByRole('button',{name:'На доработку: 1'}).click()
 assert.equal(await signed.getByText('Первая афиша',{exact:false}).count(),0)
 await signed.getByText('Вторая афиша',{exact:false}).filter({visible:true}).first().waitFor()
 await signed.getByPlaceholder('Название мероприятия').fill('Нет совпадения')
 await signed.getByText('Нет событий по выбранным фильтрам').waitFor()
 await signed.getByRole('button',{name:'Сбросить фильтры'}).click()
 await signed.getByText('Первая афиша',{exact:false}).filter({visible:true}).first().waitFor()
 await signed.goto(host+'/account?section=security');await signed.getByText(user.email,{exact:true}).filter({visible:true}).first().waitFor()
 await signed.getByRole('button',{name:'Запросить ссылку для смены пароля'}).click();await signed.getByText('Если этот адрес подходит для запроса',{exact:false}).waitFor();assert.equal(writes.at(-1).path,'/auth/v1/recover')
 assert.deepEqual(errors,[])
 console.log('PASS resend, reset request, signup validation, recovery-only session, password reset and organizer filters')
}finally{await browser.close()}

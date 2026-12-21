import {chromium} from 'playwright'
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']})
const host=process.env.TEST_SITE_URL||'http://127.0.0.1:4179'
const owner='10000000-0000-4000-8000-000000000001',member='10000000-0000-4000-8000-000000000002',eventId='10000000-0000-4000-8000-000000000003'
const event={id:eventId,slug:'community-test',title:'Тестовый квартирник',organizer_id:owner,category:'Концерт',event_date:new Date(Date.now()+20*86400000).toISOString().slice(0,10),event_time:'18:00',city:'Москва',venue:'Тестовый зал',status:'active',free_registration_enabled:false,age_rating:'12+',notes:[],gradient_from:'#0E2E2B',gradient_to:'#0B0A0D',ticket_tiers:[{id:'10000000-0000-4000-8000-000000000004',price:1500,name:'Билет',capacity:0,sold:0,sort_order:0}]}
let profile={organizer_id:owner,display_name:'Тестовая команда',bio:'Культура и музыка',city:'Москва',published:true}
const favorites=new Set(), follows=new Set(), writes=[],errors=[]
function check(v,label){if(!v)throw Error(label);console.log('PASS',label)}
async function setup(uid){
 const page=await browser.newPage({viewport:{width:390,height:844}})
 const user=uid?{id:uid,email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString(),is_anonymous:false}:null
 if(uid){
  const token=[{alg:'HS256',typ:'JWT'},{sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(s=>Buffer.from(JSON.stringify(s)).toString('base64url')).join('.')+'.signature'
  await page.addInitScript(s=>localStorage.setItem('sb-jetuna-test-auth-token',JSON.stringify(s)),{access_token:token,refresh_token:'mock-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})
 }
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),method=req.method()
  if(url.origin===host||url.protocol==='data:')return r.continue()
  if(url.hostname!=='jetuna-test.invalid')return r.abort()
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,HEAD,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'}
  const send=(data,status=200)=>r.fulfill({status,headers,body:JSON.stringify(data)})
  if(method==='OPTIONS')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/rpc/record_event_view')return r.fulfill({status:204,headers})
  if(url.pathname==='/rest/v1/events')return send(req.headers().accept?.includes('vnd.pgrst.object')?event:[event])
  if(url.pathname==='/rest/v1/profiles')return send([{id:uid,role:uid===owner?'organizer':'buyer'}])
  if(url.pathname==='/auth/v1/user')return send(user)
  if(url.pathname==='/rest/v1/organizer_public_profiles'){
   if(method==='PATCH'||method==='POST'){writes.push({uid,method,path:url.pathname,body:req.postDataJSON()});profile={...profile,...req.postDataJSON()};return send(profile)}
   const visible=profile.published || (uid===owner&&!url.searchParams.has('published'))
   return send(visible?[profile]:[])
  }
  if(['/rest/v1/event_favorites','/rest/v1/organizer_follows'].includes(url.pathname)){
   const fav=url.pathname.endsWith('event_favorites'),set=fav?favorites:follows,key=fav?'event_id':'organizer_id',value=fav?eventId:owner
   if(method==='POST'||method==='DELETE'){
     writes.push({uid,method,path:url.pathname,body:req.postDataJSON?.()||null,search:url.search})
     if(method==='POST')set.add(uid);else set.delete(uid)
     return r.fulfill({status:204,headers})
   }
   return send(set.has(uid)?[{[key]:value}]:[])
  }
  if(method!=='GET'&&method!=='HEAD')writes.push({uid,method,path:url.pathname})
  return send([])
 })
 return page
}
try{
 const guest=await setup(null)
 await guest.goto(host+'/events/community-test')
 await guest.getByRole('button',{name:'В избранное',exact:true}).click()
 await guest.getByRole('button',{name:'Убрать из избранного'}).waitFor()
 await guest.goto(host+'/favorites')
 await guest.getByRole('link',{name:/Тестовый квартирник/}).waitFor()
 check(writes.length===0,'Guest favorites local, no database writes')
 await guest.getByRole('button',{name:'Убрать из избранного'}).click()
 await guest.getByText('Пока нет сохранённых событий').waitFor()
 check(true,'Guest favorite can be removed')
 await guest.goto(host+'/community')
 await guest.getByRole('link',{name:/Тестовая команда/}).click()
 await guest.waitForURL('**/organizers/'+owner)
 await guest.getByRole('heading',{name:'Тестовая команда',level:1}).waitFor()
 await guest.getByRole('link',{name:'Войти и подписаться'}).waitFor()
 check(await guest.getByRole('link',{name:'Войти и подписаться'}).isVisible(),'Guest must sign in to follow')
 await guest.getByRole('link',{name:/Тестовый квартирник/}).waitFor()
 check(await guest.getByRole('link',{name:/Тестовый квартирник/}).isVisible(),'Published profile shows organizer events')
 check(await guest.evaluate(()=>document.body.scrollWidth===innerWidth),'Public organizer mobile layout')
 await guest.screenshot({path:'/tmp/jetuna-v53-community-mobile.png',fullPage:true})
 const p=await setup(member)
 await p.goto(host+'/events/community-test')
 await p.getByRole('button',{name:'В избранное',exact:true}).click()
 await p.getByRole('button',{name:'Убрать из избранного'}).waitFor()
 check(favorites.has(member),'Signed-in user saves cloud favorite')
 await p.goto(host+'/account?section=favorites')
 await p.getByRole('link',{name:/Тестовый квартирник/}).waitFor()
 await p.getByRole('button',{name:'Убрать из избранного'}).click()
 await p.getByText('Пока нет сохранённых событий').waitFor()
 check(!favorites.has(member),'Account removes own favorite')
 await p.goto(host+'/organizers/'+owner)
 await p.getByRole('button',{name:'Подписаться',exact:true}).click()
 await p.getByRole('button',{name:/Вы подписаны/}).waitFor()
 await p.goto(host+'/account?section=follows')
 await p.getByRole('link',{name:/Тестовая команда/}).waitFor()
 await p.getByRole('button',{name:'Отписаться'}).click()
 await p.getByText('Пока нет подписок').waitFor()
 check(!follows.has(member),'Follow and unfollow through account')
 const org=await setup(owner)
 await org.goto(host+'/organizer/profile')
 await org.getByLabel('Публичное название').fill('Новая тестовая команда')
 await org.getByRole('button',{name:'Сохранить публикацию'}).click()
 await org.getByText('Страница опубликована.').waitFor()
 check(profile.display_name==='Новая тестовая команда','Organizer edits own public profile')
 await org.getByRole('button',{name:'Снять с публикации'}).click()
 await org.getByText('Черновик сохранён, страница скрыта.').waitFor()
 await guest.goto(host+'/organizers/'+owner)
 await guest.getByText('Страница ещё не опубликована').waitFor()
 check(!profile.published,'Unpublished profile hidden from public')
 check(writes.every(w=>['/rest/v1/organizer_public_profiles','/rest/v1/event_favorites','/rest/v1/organizer_follows'].includes(w.path)),'No payment or event writes')
 check(errors.length===0,'No runtime errors')
}finally{await browser.close()}

import { aboutCopy } from '../src/lib/aboutCopy.js'
import {CITY_PAGES} from '../src/lib/discovery.js'
import { publicTitle } from '../src/lib/eventCopy.js'
// Build public crawler-readable metadata and sitemap; no private data or order/payment APIs.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import path from 'node:path'
const SITE='https://jetona.ru',DIST=path.resolve('dist')
const url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_ANON_KEY
const safeSlug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,199}$/i.test(s)
const escape=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')
const clean=s=>String(s??'').replace(/\s+/g,' ').trim()
const short=s=>clean(s).slice(0,200)
function picture(s){try{const u=new URL(s||'/pwa/icon-512.png',SITE);if(u.protocol==='https:')return u.href}catch{}return SITE+'/pwa/icon-512.png'}
async function rest(table,params){const r=await fetch(url+'/rest/v1/'+table+'?'+new URLSearchParams(params),{headers:{apikey:key,Authorization:'Bearer '+key}});if(!r.ok)throw Error(table+': '+r.status);return r.json()}
// Use function replacements so dollar signs in organizer-supplied content stay literal.
function updateMeta(html,attr,value){return html.replace(new RegExp('(<meta\\s+'+attr+'\\s+content=")[^"]*("\\s*/?>)'),(_,a,b)=>a+escape(value)+b)}
const template=await readFile(path.join(DIST,'index.html'),'utf8'),pages=[]
const website={'@context':'https://schema.org','@type':'WebSite',name:'Jetūna',url:SITE+'/',inLanguage:'ru'}
await writeFile(path.join(DIST,'index.html'),template.replace('</head>',()=>'<script type="application/ld+json">'+JSON.stringify(website)+'</script></head>'))
async function render(route,title,description,image,extra=''){
 const canonical=SITE+'/'+route+'/',fullTitle=title+' — Jetūna',img=picture(image)
 let h=template.replace(/<title>[^<]*<\/title>/,()=>'<title>'+escape(fullTitle)+'</title>').replace(/<link rel="canonical" href="[^"]*"\s*\/>/,()=>'<link rel="canonical" href="'+escape(canonical)+'" />')
 for(const [attr,value] of [['name="description"',description],['property="og:title"',fullTitle],['property="og:description"',description],['property="og:url"',canonical],['property="og:image"',img],['property="og:image:alt"',title],['name="twitter:title"',fullTitle],['name="twitter:description"',description],['name="twitter:image"',img],['name="twitter:card"',image?'summary_large_image':'summary']])h=updateMeta(h,attr,value)
 if(extra)h=h.replace('</head>',()=>extra+'</head>')
 const dir=path.join(DIST,route);await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'index.html'),h)
 pages.push(canonical)
}
// Auth callbacks must be actual static pages, not 404 redirects carrying tokens.
for(const [route,title] of [['account','Личный кабинет'],['account/concert-ticket','Проверка заказа'],['account/owner-ticket','Мои билеты'],['auth','Вход'],['auth/reset','Восстановление пароля'],
 ['organizer','Кабинет организатора'],['organizer/analytics','Аналитика'],['organizer/profile','Публичная страница'],
 ['organizer/review','Проверка организатора'],['organizer/events/new','Создать афишу'],['organizer/scan','Проверка приглашений'],
 ['admin','Управление Jetūna'],['admin/moderation','Модерация'],['favorites','Избранное'],
 ['checkout','Продажи временно закрыты'],['checkout/confirmation','Продажи временно закрыты']]){
 const dir=path.join(DIST,route);await mkdir(dir,{recursive:true})
 const h=template.replace(/<title>[^<]*<\/title>/,()=>'<title>'+title+' — Jetūna</title>').replace('content="index,follow"','content="noindex,nofollow"').replace(/<link rel="canonical" href="[^"]*"\s*\/>/,()=>'<link rel="canonical" href="'+SITE+'/'+route+'/" />')
 await writeFile(path.join(dir,'index.html'),h)
}
await render('catalog','Афиша событий','Ближайшие концерты, культурные вечера и встречи в России.')
await render('install','Установить Jetūna','Добавьте афишу на главный экран смартфона.')
await render('calendar','Культурный календарь','Концерты, культурные вечера и встречи в России.')
await render('organizers','Организаторам','Как разместить афишу, настроить билеты и отслеживать интерес к событию.')
await render('pricing','Тарифы для организаторов','Рассчитайте выручку и комиссию Jetūna для разных категорий билетов.')
await render('archive','Архив событий','Прошедшие события.')
await render('artists','Артисты','Страницы артистов и календарь предстоящих выступлений.')
await render('help','Помощь зрителям','Билеты, регистрация и вопросы по заказам.')
await render('delete-account','Удаление аккаунта Jetūna','Как запросить удаление аккаунта и связанных данных без входа.')
await render('venues','Площадки','Расписание событий по площадкам и городам.')
await render('community','Сообщество','Организаторы культурных мероприятий.')
// All sitemap-listed public information routes must resolve to real static HTML.
for(const [route,title] of [['about','О нас'],['careers','Вакансии'],['contacts','Контакты'],['refund','Возврат билета'],['terms','Условия использования'],['privacy','Политика конфиденциальности']]){
 await render(route,title,route==='about'?aboutCopy.ru.lead:'Jetūna — концерты, культурные вечера, встречи и спорт в России.')
}
let cityEvents=[]
if(url&&key){
 try{
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 const events=await rest('events',{select:'id,slug,title,description,cover_image_url,category,event_date,event_time,venue,city,address',status:'eq.active',event_date:'gte.'+today,order:'event_date.asc'})
 cityEvents=events.filter(e=>safeSlug(e.slug)&&e.title)
 for(const e of events){if(!safeSlug(e.slug)||!e.title)continue;e.title=publicTitle(e.title);const when=[e.event_date,e.event_time?.slice(0,5),e.city,e.venue].filter(Boolean).join(' · ')
 const desc=short([when,clean(e.description)].filter(Boolean).join(' — '))
 const data={'@context':'https://schema.org','@type':'Event',eventStatus:'https://schema.org/EventScheduled',inLanguage:'ru',name:e.title,startDate:e.event_date,...(e.event_time&&['Москва','Санкт-Петербург'].includes(e.city)?{startDate:e.event_date+'T'+e.event_time.slice(0,5)+':00+03:00'}:{}),eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',location:{'@type':'Place',name:e.venue||e.city,address:{'@type':'PostalAddress',streetAddress:e.address||undefined,addressLocality:e.city||undefined,addressCountry:'RU'}},description:clean(e.description)||desc,image:picture(e.cover_image_url),url:SITE+'/events/'+e.slug+'/'}
 // No offers, availability or ticket sales claims. Escape '<' to prevent closing script injection.
 await render('events/'+e.slug,clean(e.title),desc,e.cover_image_url,'<script type="application/ld+json">'+JSON.stringify([data,{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:['Главная','Афиша',e.title].map((name,i)=>({'@type':'ListItem',position:i+1,name,item:[SITE+'/',SITE+'/catalog/',data.url][i]}))}]).replace(/</g,'\\u003c')+'</script>')
 }
 try{const [artists,links]=await Promise.all([rest('artists',{select:'slug,display_name,description',published:'eq.true'}),rest('artist_events',{select:'artist_slug,event_id'})]);for(const a of artists){if(!safeSlug(a.slug)||!a.display_name)continue;const ev=cityEvents.find(e=>links.some(l=>l.artist_slug===a.slug&&l.event_id===e.id)&&e.cover_image_url);await render('artists/'+a.slug,a.display_name,short([ev&&[ev.event_date,ev.city,ev.title].filter(Boolean).join(' · '),a.description].filter(Boolean).join(' — '))||'Выступления артиста на Jetūna.',ev?.cover_image_url)}}catch(e){console.warn('[prerender] Artist metadata:',e.message)}
 }catch(e){console.warn('[prerender] Event metadata:',e.message)}
}else console.warn('[prerender] Missing Supabase environment — public static pages only.')
// Only approved public listings. Never embed prices, tickets, contacts or organizer IDs.
const schedule=cityEvents.map(e=>({
 slug:e.slug,title:publicTitle(e.title),city:e.city,venue:e.venue,address:e.address,
 category:e.category,day:e.event_date,time:e.event_time?.slice(0,5),
 image:e.slug==='bakhrom-kodir-kvartirnik-2027'?'/images/bakhrom-kodir-2027.webp':
   (/^\/images\/[a-z0-9_-]+\.(webp|png|jpg)$/i.test(e.cover_image_url)?e.cover_image_url:null)
}))
await writeFile(path.join(DIST,'public-schedule.json'),JSON.stringify({created:Date.now(),events:schedule}))
// Standalone read-only snapshot for browsers unable to run the application.
const updated=new Date().toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})
const cards=schedule.map(e=>{
 const when=[e.day.split('-').reverse().join('.'),e.time].filter(Boolean).join(' · ')
 const where=[e.city,e.venue,e.address].filter(Boolean).join(' · ')
 const photo=e.image==='/images/bakhrom-kodir-2027.webp'?'/images/bakhrom-kodir-2027.jpg':e.image
 return '<article>'+(photo?'<img alt="" src="'+escape(photo)+'">':'')+
   '<div><b>'+escape(when)+'</b><h2>'+escape(e.title)+'</h2><p>'+escape(where)+'</p></div></article>'
}).join('')
await mkdir(path.join(DIST,'lite'),{recursive:true})
await writeFile(path.join(DIST,'lite','index.html'),`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Лёгкая афиша — Jetūna</title>
<style>body{background:#f5f3ef;color:#102f2b;font:17px/1.5 sans-serif;max-width:680px;margin:auto;padding:20px;word-wrap:break-word}article{background:white;border-radius:20px;overflow:hidden;margin:22px 0}article div{padding:20px}img{display:block;width:100%}h1,h2{line-height:1.2}b,a{color:#00695e}small{display:block}</style></head>
<body><h1>Jetūna · Афиша</h1><small>Копия от ${escape(updated)} МСК. Данные могут измениться. Продажи закрыты.</small>
${cards||'<p>События пока недоступны. Попробуйте позже.</p>'}
<a href="/?full=1">Полная версия сайта</a></body></html>`)
for(const region of CITY_PAGES){
 const featured=cityEvents.find(e=>e.city===region.city&&e.cover_image_url)
 await render(region.path.slice(1),region.title,region.description,featured?.cover_image_url)
}
const sitemap=await readFile(path.resolve('public/sitemap.xml'),'utf8')
const existing=new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]))
await writeFile(path.join(DIST,'sitemap.xml'),sitemap.replace('</urlset>',()=>[...new Set(pages)].filter(p=>!existing.has(p)).map(p=>'  <url><loc>'+escape(p)+'</loc></url>').join('\n')+'\n</urlset>'))
console.log('[prerender] Generated '+pages.length+' public pages.')

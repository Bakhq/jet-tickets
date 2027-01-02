import { aboutCopy } from './aboutCopy.js'
const SITE='https://jetona.ru'
const DEFAULT_DESC='Jetūna — концерты, культурные вечера, встречи и спорт в России.'
const ROUTES={
 '/':['Jetūna — афиша концертов и встреч',DEFAULT_DESC],
 '/catalog':['Афиша событий — Jetūna','Ближайшие концерты, культурные вечера и встречи в России.'],
 '/artists':['Артисты — Jetūna','Страницы артистов и календарь предстоящих выступлений.'],
 '/archive':['Архив событий — Jetūna','Прошедшие события.'],
 '/calendar':['Культурный календарь — Jetūna','Концерты, культурные вечера и встречи в России.'],
 '/help':['Помощь зрителям — Jetūna','Билеты, регистрация и вопросы по заказам.'],
 '/venues':['Площадки — Jetūna','Расписание событий по площадкам и городам.'],
 '/community':['Сообщество — Jetūna','Организаторы культурных мероприятий.'],
 '/delete-account':['Удаление аккаунта Jetūna — Jetūna','Как запросить удаление аккаунта без входа.'],
 '/install':['Установить Jetūna — Jetūna','Добавьте афишу на главный экран смартфона.'],
 '/organizers':['Организаторам — Jetūna','Как разместить афишу, настроить билеты и отслеживать интерес к событию.'],
 '/about':['О нас — Jetūna',aboutCopy.ru.lead],'/contacts':['Контакты — Jetūna',DEFAULT_DESC],'/privacy':['Политика конфиденциальности — Jetūna',DEFAULT_DESC],'/terms':['Условия использования — Jetūna',DEFAULT_DESC],'/careers':['Вакансии — Jetūna',DEFAULT_DESC],'/pricing':['Тарифы — Jetūna',DEFAULT_DESC],'/refund':['Возврат билета — Jetūna',DEFAULT_DESC]
}
export function setSeo(path,title,description,image,index=true){
 const canonical=SITE+(path==='/'?'/':path.replace(/\/$/,'')+'/')
 let img=SITE+'/pwa/icon-512.png'
 try{const u=new URL(image||img,SITE);if(u.protocol==='https:')img=u.href}catch{}
 document.title=title
 const set=(selector,attr,value)=>{const el=document.querySelector(selector);if(el)el.setAttribute(attr,value)}
 set('link[rel="canonical"]','href',canonical)
 for(const [name,value] of Object.entries({description,robots:index?'index,follow':(/^\/(auth|account|organizer|admin|checkout)(\/|$)/.test(path)?'noindex,nofollow':'noindex,follow'),'twitter:title':title,'twitter:description':description,'twitter:image':img,'twitter:card':image?'summary_large_image':'summary'}))set('meta[name="'+name+'"]','content',value)
 for(const [name,value] of Object.entries({'og:title':title,'og:description':description,'og:url':canonical,'og:image':img,'og:image:alt':title}))set('meta[property="'+name+'"]','content',value)
}
const localized={
 '/contacts':['Контакты','Тамос'], '/careers':['Вакансии','Ҷойҳои кори холӣ'],
 '/terms':['Условия использования','Шартҳои истифода'], '/privacy':['Политика конфиденциальности','Сиёсати махфият'],
 '/refund':['Возврат билета','Баргардонидани чипта'], '/install':['Установить приложение','Насби барнома'],
 '/artist-studio':['Кабинет артиста','Утоқи ҳунарманд'], '/venue-desk':['Кабинет площадки','Утоқи макон'],
 '/auth':['Вход','Воридшавӣ']
}
export function routeSeo(path,lang='ru'){
 const route=path.replace(/\/$/,'')
 if(localized[route]){
  const title=localized[route][lang==='tg'?1:0]
  return setSeo(route,title+' — Jetūna',lang==='tg'?title+' дар Jetūna':ROUTES[route]?.[1]||title,null,Boolean(ROUTES[route]))
 }
 const clean=path.replace(/\/$/,'')||'/',data=ROUTES[clean];setSeo(clean,...(data||(clean==='/favorites'?['Избранное — Jetūna',DEFAULT_DESC]:['Jetūna',DEFAULT_DESC])),null,!!data)}

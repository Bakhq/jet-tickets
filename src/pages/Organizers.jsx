import {useEffect} from 'react'
import {Link} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'
import {useAuth} from '../context/AuthContext.jsx'
import {useLanguage} from '../lib/language.js'
import {setSeo} from '../lib/seo.js'

export default function Organizers(){
 const {lang,t}=useLanguage()
 const {session,profile,loading}=useAuth()
 const tj=lang==='tg'
 const title=t('Организаторам')
 const lead=tj?'Эълонро ҷойгир кунед, навъҳои чиптаро интихоб кунед ва таваҷҷуҳи тамошобинонро пайгирӣ намоед.':'Разместите афишу, настройте билеты и следите за интересом зрителей.'
 useEffect(()=>{setSeo('/organizers',title+' — Jetūna',lead)},[title,lead])
 const signed=session&&!session.user?.is_anonymous
 const steps=tj?[
  ['Эълон созед','Сурат, сана, вақт ва суроғаи чорабиниро илова кунед. Пеш аз фиристодан эълонро бинед.'],
  ['Шартҳои иштирокро муайян кунед','Сабти номи ройгонро кушоед ё то 10 навъи чиптаро бо нарх, шумораи ҷойҳо ва давраи фурӯш пешниҳод кунед.'],
  ['Эълонро барои санҷиш фиристед','Маъмур эълон ва нархҳоро месанҷад. Агар ислоҳ лозим шавад, шарҳро дар утоқи худ мебинед.'],
  ['Пайвандро паҳн кунед','Пас аз нашр пайвандро ба тамошобинон фиристед. Боздидҳо, сабтҳои ном ва иловаҳо ба баргузидаҳоро дар утоқи худ бинед.']
 ]:[
  ['Создайте афишу','Загрузите обложку, укажите дату, время и адрес. Посмотрите, как будет выглядеть афиша перед отправкой.'],
  ['Выберите условия участия','Откройте бесплатную регистрацию или предложите до 10 категорий билетов. Для каждой задайте цену, количество мест и период продаж.'],
  ['Отправьте на проверку','Администратор проверит афишу и цены. Если понадобятся правки, вы увидите комментарий в кабинете.'],
  ['Поделитесь ссылкой','После публикации отправьте ссылку зрителям. В кабинете можно следить за просмотрами, добавлениями в избранное и регистрациями.']
 ]
 return <StaticPage lang={lang} title={title} lead={lead}>
  <section className="rounded-3xl bg-[#103f39] text-white p-6 sm:p-8">
   <h2 className="text-2xl font-semibold">{tj?'Ҷойгир кардани эълон ройгон аст':'Публикация афиши бесплатна'}</h2>
   <p className="my-4">{tj?'Ҳоло эълон ва сабти номи ройгон дастрасанд. Фурӯши чиптаҳо ҳанӯз оғоз нашудааст.':'Сейчас доступны публикация и бесплатная регистрация гостей. Платные продажи пока закрыты.'}</p>
   {!loading&&<div className="flex flex-wrap gap-4 items-center">
    {!signed?<Link className="primary-action" to="/auth" state={{organizerSignup:true}}>{tj?'Сабти ном':'Стать организатором'}</Link>:
     profile?.role==='organizer'?<Link className="primary-action" to="/organizer/events/new">{tj?'Эълон созед':'Создать афишу'}</Link>:
     <Link className="primary-action" to="/contacts">{tj?'Савол додан':'Запросить доступ'}</Link>}
    {(!signed||profile?.role==='organizer')&&<Link className="underline" to="/organizer">{t('Кабинет организатора')}</Link>}
   </div>}
  </section>
  <section className="grid sm:grid-cols-2 gap-3">
   {(tj?[
    ['Пеш аз чорабинӣ','Шумораи ҷойҳоро муайян кунед ва барои меҳмонон сабти номи ройгон кушоед.','Ҳисоби буҷет','/pricing'],
    ['Баъд аз нашр','Дар саҳифаи чорабинӣ аз бахши мубодила барои шабакаҳои иҷтимоӣ сурат созед.','Афиша','/catalog']
   ]:[
    ['Планируйте расходы','Сравните затраты на зал и команду с ожидаемой выручкой. Узнайте, сколько мест нужно заполнить.','Рассчитать бюджет','/pricing'],
    ['Подготовьте анонс','После публикации откройте «Поделиться» на странице события. Там можно скачать афишу для поста, сторис или Telegram и скопировать текст.','Посмотреть афишу','/catalog']
   ]).map(([name,body,cta,to])=><article key={to} className="rounded-2xl bg-white border border-border p-5 flex flex-col gap-3">
    <h2 className="font-semibold text-lg">{name}</h2><p className="flex-1">{body}</p><Link className="underline" to={to}>{cta} →</Link>
   </article>)}
  </section>
  <h2 className="font-bold text-2xl">{tj?'Чӣ тавр оғоз кунем?':'Как разместить событие'}</h2>
  <ol className="grid gap-5">
   {steps.map(([name,body],i)=><li className="flex gap-4" key={name}>
    <span className="text-teal-deep font-bold text-xl" aria-hidden="true">0{i+1}</span>
    <div><h2 className="font-semibold text-lg">{name}</h2><p className="text-muted-2">{body}</p></div>
   </li>)}
  </ol>
  <Link className="flex justify-between gap-4 bg-white border border-border rounded-2xl p-5 text-teal-deep font-bold" to="/why">{tj?'Чаро Jetūna?':'Почему Jetūna?'} <span aria-hidden="true">→</span></Link>
  <p>{tj?'Савол доред?':'Остались вопросы?'} <Link className="underline" to="/contacts">{t('Контакты')}</Link></p>
 </StaticPage>
}

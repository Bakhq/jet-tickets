import {useEffect} from 'react'
import {Link} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'
import {useLanguage} from '../lib/language.js'
import {setSeo} from '../lib/seo.js'

export default function Why(){
 const {lang}=useLanguage()
 const tj=lang==='tg'
 const title=tj?'Чаро Jetūna?':'Почему Jetūna?'
 const lead=tj?'Аз шиносоӣ бо ҳунарманд то вохӯрӣ дар консерт.':'От знакомства с артистом до встречи в зале.'
 useEffect(()=>{setSeo('/why',title,lead)},[title,lead])
 const cards=tj?[
  ['Барои тамошобинон','Як шомро интихоб кунед','Сана, нарх ва роҳро бинед. Чорабиниро ба тақвим илова кунед ё аз оғози фурӯш огоҳ шавед.','Афиша','/catalog'],
  ['Барои мухлисон','Аз баромади нав бохабар шавед','Ба ҳунарманд обуна шавед ва барои консерт шаҳри худро пешниҳод кунед.','Ҳунармандон','/artists'],
  ['Барои баргузоркунандагон','Меҳмононро ҷамъ кунед','Эълонро ройгон нашр кунед, сабти номро кушоед ва шумораи меҳмононро пайгирӣ кунед.','Имкониятҳо','/organizers']
 ]:[
  ['Зрителям','Спланируйте вечер','Посмотрите цену, время и маршрут до площадки. Добавьте встречу в календарь с напоминанием. Если продажи закрыты, проверьте лист ожидания.','Выбрать событие','/catalog'],
  ['Поклонникам','Позовите артиста в свой город','Подпишитесь на артиста и предложите город для концерта. Так музыкант узнает, где его ждут, ещё до бронирования зала.','Найти артиста','/artists'],
  ['Организаторам','Соберите гостей по одной ссылке','Разместите афишу бесплатно, откройте регистрацию и следите за тем, сколько человек записалось.','Узнать об условиях','/organizers']
 ]
 return <StaticPage lang={lang} title={title} lead={lead}>
 {cards.map(([tag,name,body,cta,url],i)=><Link key={url} to={url} className={'rounded-3xl p-6 sm:p-8 border border-border '+(i?'bg-white text-ink-2':'bg-[#103f39] text-white')}>
 <span className="text-sm tracking-wide">0{i+1} · {tag}</span>
 <h2 className="my-3 font-bold text-2xl">{name}</h2><p className="leading-relaxed">{body}</p>
 <span className="mt-5 block font-semibold underline underline-offset-4">{cta} ↗</span></Link>)}
 <Link className="underline" to="/artist-studio">{tj?'Утоқи ҳунарманд':'Кабинет артиста'} →</Link>
 </StaticPage>
}

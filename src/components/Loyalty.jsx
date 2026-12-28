import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'
import {promotionQr} from '../lib/socialPoster.js'
import {useLanguage} from '../lib/language.js'
import {preview,progress} from '../lib/bonus.js'

async function request(op,args={}){
 const {data,error}=await supabase.rpc('loyalty',{op,args})
 if(error||data==null)throw Error()
 return data
}
const box='rounded-2xl bg-white border border-border p-4 sm:p-5 grid grid-cols-1 gap-3 min-w-0 text-sm my-4'
function useWords(){
 const {lang}=useLanguage()
 return (ru,tg)=>lang==='tg'?tg:ru
}
function Terms(){
 const tr=useWords()
 return <details>
  <summary className="font-semibold cursor-pointer py-2">{tr('Как начисляются баллы?','Холҳо чӣ гуна ҳисоб мешаванд?')}</summary>
  <ul className="grid gap-2 my-2">
   <li>{tr('+100 за каждое отдельное событие организатора, если после вступления отмечен вход по вашему оплаченному заказу.','+100 барои ҳар чорабинии алоҳидаи ташкилкунанда, агар баъди ҳамроҳшавӣ воридшавӣ аз рӯи фармоиши пардохтшудаи шумо сабт гардад.')}</li>
   <li>{tr('+50 за каждого друга, который оформил карту по вашей ссылке и посетил хотя бы одно оплаченное событие этого организатора.','+50 барои ҳар дӯсте, ки аз пайванди шумо корт гирифта, дар ҳадди ақал як чорабинии пулакии ҳамин ташкилкунанда иштирок кардааст.')}</li>
   <li>{tr('Возвраты и бесплатные регистрации не учитываются. Баллы определяют уровень карты и не расходуются при применении скидки.','Маблағҳои баргардонидашуда ва сабтҳои ройгон ба ҳисоб намераванд. Холҳо сатҳи кортро муайян мекунанд ва ҳангоми тахфиф кам намешаванд.')}</li>
  </ul>
 </details>
}
export function LoyaltySettings(){
 const tr=useWords()
 const [rules,set]=useState(null),[notice,say]=useState(''),[busy,lock]=useState(false)
 const [total,price]=useState('2000')
 const saving=rules&&preview(rules,Number(total))
 async function run(op,args){
  lock(true);say('')
  try{set(await request(op,args));if(op==='save')say(tr('Правила сохранены.','Қоидаҳо сабт шуданд.'))}
  catch{say(tr('Не удалось загрузить или сохранить настройки. Повторите попытку.','Танзимот бор ё сабт нашуд. Дубора санҷед.'))}
  finally{lock(false)}
 }
 return <div className={box}>
  <h2 className="font-bold text-lg">{tr('Программа лояльности','Барномаи вафодорӣ')}</h2>
  {!rules?<button disabled={busy} className="secondary-action" onClick={()=>run('settings')}>{tr('Настроить программу','Танзими барнома')}</button>:
  <form className="grid gap-3" onSubmit={e=>{e.preventDefault();if(!busy&&preview(rules,2000))run('save',rules)}}>
   <Terms/>
   <label><input disabled={busy} type="checkbox" checked={rules.enabled} onChange={e=>{say('');set({...rules,enabled:e.target.checked})}}/> {tr('Включить программу для своих событий','Барномаро барои чорабиниҳои худ фаъол кунед')}</label>
   <div className="grid gap-3 md:grid-cols-2">{[
    ['silver',tr('Серебро · баллы','Нуқра · холҳо'),99999],['silver_pct',tr('Скидка серебра, %','Тахфифи нуқра, %'),49],
    ['gold',tr('Золото · баллы','Тилло · холҳо'),100000],['gold_pct',tr('Скидка золота, %','Тахфифи тилло, %'),50]
   ].map(([key,title,max])=>
    <label key={key} className="workspace-field">{title}<input disabled={busy} type="number" required min="1" max={max} name={key} value={rules[key]??''} onChange={e=>{say('');set({...rules,[key]:e.target.value===''?null:Number(e.target.value)})}}/></label>)}</div>
   {!preview(rules,2000)&&<p role="alert">{tr('Укажите целые значения. Порог и скидка золота должны быть выше, чем у серебра.','Ададҳои бутунро ворид кунед. Ҳад ва тахфифи тилло бояд аз нуқра зиёд бошад.')}</p>}
   <div className="p-4 rounded-xl bg-[#edf6f1] grid gap-2">
    <label>{tr('Пример брони, ₽','Намунаи брон, ₽')} <input className="w-28 border rounded-lg bg-white p-2" inputMode="numeric" value={total} onChange={e=>price(e.target.value.replace(/[^0-9]/g,'').slice(0,7))}/></label>
    <p aria-live="polite">{saving?tr('Экономия с картой','Сарфа бо корт')+' · '+tr('Серебро','Нуқра')+' −'+saving[0]+' ₽ · '+tr('Золото','Тилло')+' −'+saving[1]+' ₽':tr('Проверьте правила и сумму от 1 до 1 000 000 ₽.','Қоидаҳо ва маблағи аз 1 то 1 000 000 ₽-ро санҷед.')}</p>
   </div>
   <p>{tr('Карту оформляют на публичной странице организатора. Новые правила действуют для всех карт. Скидка заменяет промокод. Скидка в действующей брони сохраняется до её окончания.','Кортро дар саҳифаи ташкилкунанда мегиранд. Қоидаҳои нав ба ҳамаи кортҳо дахл доранд. Тахфиф ҷойи промокодро мегирад. Тахфифи брони фаъол то анҷоми он нигоҳ дошта мешавад.')}</p>
   <button className="primary-action" disabled={busy||!preview(rules,2000)}>{tr('Сохранить правила','Сабти қоидаҳо')}</button>
  </form>}
  <span role="status">{notice}</span>
 </div>
}
export function LoyaltyCards(){
 const tr=useWords()
 const [items,set]=useState(null),[attempt,retry]=useState(0),[limit,more]=useState(6)
 useEffect(()=>{
  let live=true
  set(null)
  request('owners').then(rows=>{if(live)set(rows)}).catch(()=>{if(live)set(false)})
  return ()=>{live=false}
 },[attempt])
 return <div className="min-w-0">
  <div className={box}>
   <p>{tr('У каждого организатора своя карта. Баллы и скидки разных карт не складываются.','Ҳар ташкилкунанда корти худро дорад. Холҳо ва тахфифҳои кортҳои гуногун ҷамъ намешаванд.')}</p>
   <Terms/>
   {items===null?<p role="status">{tr('Загружаем карты…','Кортҳо бор мешаванд…')}</p>:items===false?<p role="alert">{tr('Не удалось загрузить карты.','Кортҳо бор нашуданд.')}</p>:items.length===0?
    <p>{tr('У вас пока нет карт. Откройте страницу организатора и нажмите «Проверить программу». Если программа доступна, оформите карту.','Ҳоло корт надоред. Дар саҳифаи ташкилкунанда «Санҷидани барнома»-ро пахш кунед. Агар барнома фаъол бошад, корт гиред.')}</p>:
    <strong>{tr('Мои карты','Кортҳои ман')} · {items.length}</strong>}
   <div className="flex flex-wrap gap-3">
    <Link className="primary-action" to="/community">{tr('Найти организатора','Ёфтани ташкилкунанда')} ↗</Link>
    <button className="secondary-action" disabled={items===null} onClick={()=>retry(x=>x+1)}>{tr('Обновить список карт','Нав кардани рӯйхат')}</button>
   </div>
  </div>
  {items&&items.slice(0,limit).map(o=><LoyaltyCard key={o.id} owner={o.id} name={o.name} reload={()=>retry(x=>x+1)} auto/>)}
  {items?.length>limit&&<button className="secondary-action" onClick={()=>more(n=>n+6)}>{tr('Ещё карты','Кортҳои бештар')}</button>}
 </div>
}
export function LoyaltyCard({owner,name,referral,reload,auto=false}){
 const tr=useWords()
 const [card,set]=useState(null),[busy,lock]=useState(auto),[notice,say]=useState(''),[confirm,ask]=useState(false)
 const [failed,fail]=useState(false)
 useEffect(()=>{
  if(!auto)return
  let live=true
  request('card',{owner}).then(r=>{if(live)set(r)}).catch(()=>{if(live)fail(true)}).finally(()=>{if(live)lock(false)})
  return ()=>{live=false}
 },[auto,owner])
 async function run(op){
  lock(true);say('');fail(false)
  try{
   const result=await request(op,{owner,ref:op==='join'?referral:null})
   if(op==='leave'){set(null);ask(false);say(tr('Карта удалена.','Корт нест шуд.'));reload?.()}
   else set(result)
  }catch{fail(true)}
  finally{lock(false)}
 }
 const url=card?.enabled&&card.code?'https://jetona.ru/organizers/'+owner+'?friend='+card.code:''
 const [expanded,expand]=useState(false)
 const qr=useMemo(()=>{
  if(!expanded||!url)return null
  try{return promotionQr(url)}catch{return null}
 },[expanded,url])
 const p=url&&progress(card)
 const labels={start:tr('Старт','Оғоз'),silver:tr('Серебро','Нуқра'),gold:tr('Золото','Тилло')}
 return <section className={box}>
  <h3 className="font-bold text-lg break-words">{name||tr('Карта лояльности','Корти вафодорӣ')}</h3>
  {name&&<Link className="underline" to={'/organizers/'+owner}>{tr('События организатора','Чорабиниҳои ташкилкунанда')} ↗</Link>}
  <button className="inline-action" disabled={busy} onClick={()=>run('card')}>{busy?tr('Загрузка…','Боргирӣ…'):card?tr('Обновить карту','Нав кардани корт'):tr('Проверить программу','Санҷидани барнома')}</button>
  {failed&&<p role="alert">{tr('Действие не выполнено. Проверьте ссылку и повторите попытку.','Амал иҷро нашуд. Пайвандро санҷед ва дубора кӯшиш кунед.')}</p>}
  {card&&!card.enabled&&<p>{tr('Программа сейчас выключена.','Барнома ҳоло ғайрифаъол аст.')}</p>}
  {card?.enabled&&<>
   {!auto&&<Terms/>}
   <p>{labels.silver} · {card.silver} {tr('баллов','хол')} · {card.silver_pct}% {tr('скидки','тахфиф')}<br/>{labels.gold} · {card.gold} {tr('баллов','хол')} · {card.gold_pct}% {tr('скидки','тахфиф')}</p>
   {url?<div className="rounded-2xl bg-[#173d35] text-white p-4 sm:p-5 grid grid-cols-1 gap-3 min-w-0">
    <div className="flex flex-wrap justify-between items-center gap-2">
     <strong className="text-xl">{labels[p.level]} · {card.points} {tr('баллов','хол')}</strong>
     <span className="bg-white rounded-full text-[#173d35] font-semibold px-3 py-1">{tr('Скидка','Тахфиф')} {card.pct}%</span>
    </div>
    <div role="progressbar" aria-label={tr('Уровень карты','Сатҳи корт')} aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100} className="h-2 rounded-full bg-white/25 overflow-hidden">
     <div className="bg-[#72e7ce] h-full" style={{width:p.percent+'%'}}/>
    </div>
    <p>{p.next?tr('До уровня','То сатҳи')+' «'+labels[p.next]+'» · '+p.missing+' '+tr('баллов','хол')+' · '+tr('скидка','тахфиф')+' '+card[p.next+'_pct']+'%':tr('Достигнут высший уровень','Сатҳи баландтарин ба даст омад')}</p>
    <div className="grid gap-1 border-t border-white/30 pt-3">
     <p>{tr('Посещённые события','Чорабиниҳои боздидшуда')} · {card.visits} × 100 = {card.visits*100}</p>
     <p>{tr('Друзья с отметкой входа','Дӯстони иштироккарда')} · {card.friends} × 50 = {card.friends*50}</p>
    </div>
    {card.pct>0&&<p>{tr('При бронировании выберите «Скидка по карте». С промокодом не суммируется.','Ҳангоми брон «Тахфифи корт»-ро интихоб кунед. Бо промокод ҷамъ намешавад.')}</p>}
    <details onToggle={e=>expand(e.currentTarget.open)}>
     <summary className="cursor-pointer font-semibold py-2">{tr('Пригласить друга','Даъвати дӯст')}</summary>
     {qr&&<img alt={tr('QR-код приглашения друга','Рамзи QR барои даъват')} className="my-3 w-40 max-w-full rounded-xl" src={qr}/>}
     {qr&&<p>{tr('QR-код открывает приглашение. Для входа нужен билет.','Рамзи QR даъватномаро мекушояд. Барои ворид шудан чипта лозим аст.')}</p>}
     <input className="my-3 p-3 text-black bg-white rounded-xl min-w-0 w-full" aria-label={tr('Ссылка для друга','Пайванд барои дӯст')} readOnly value={url} onFocus={e=>e.target.select()}/>
     <button className="underline" onClick={async()=>{try{await navigator.clipboard.writeText(url);say(tr('Ссылка скопирована.','Пайванд нусхабардорӣ шуд.'))}catch{say(tr('Скопируйте ссылку из поля вручную.','Пайвандро дастӣ нусхабардорӣ кунед.'))}}}>{tr('Скопировать приглашение','Нусхаи даъватнома')}</button>
    </details>
   </div>:<>
    <p>{tr('Для расчёта уровня учитываются отметки входа. Удаление карты сбросит баллы и связи с друзьями.','Барои муайян кардани сатҳ қайди воридшавӣ ба ҳисоб гирифта мешавад. Ҳангоми нест кардани корт холҳо ва робитаҳо бо дӯстон гум мешаванд.')}</p>
    {referral&&<p>{tr('При вступлении по этой ссылке друг сможет получить баллы за ваш первый вход.','Дӯсти шумо барои иштироки аввалини шумо хол гирифта метавонад.')}</p>}
    <button className="primary-action" disabled={busy} onClick={()=>run('join')}>{referral?tr('Вступить по приглашению','Бо даъват ҳамроҳ шудан'):tr('Оформить карту','Гирифтани корт')}</button>
   </>}
  </>}
  {(url||reload)&&!busy&&(!confirm?<button className="underline" onClick={()=>ask(true)}>{tr('Удалить карту','Нест кардани корт')}</button>:<div>
   <p>{tr('Баллы и связи с друзьями будут потеряны. Удалить карту?','Холҳо ва робитаҳо бо дӯстон гум мешаванд. Кортро нест мекунед?')}</p>
   <button className="secondary-action" disabled={busy} onClick={()=>run('leave')}>{tr('Да, удалить','Бале, нест кунед')}</button>
   <button className="ml-3 underline" onClick={()=>ask(false)}>{tr('Отмена','Бекор кардан')}</button>
  </div>)}
  <span role="status">{notice}</span>
 </section>
}

import {useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'
import {promotionQr} from '../lib/socialPoster.js'

async function request(op,args={}){
 const {data,error}=await supabase.rpc('loyalty',{op,args})
 if(error||data==null)throw Error()
 return data
}
const box='my-5 rounded-2xl bg-white border border-border p-5 grid gap-3 min-w-0 text-sm'
const terms='100 баллов за каждое отдельное событие с отметкой входа по вашему оплаченному заказу после вступления. Ещё 50 за каждого участника по вашей ссылке с таким входом. Возвраты исключаются. Баллы определяют уровень и не списываются.'
export function LoyaltySettings(){
 const [rules,set]=useState(null),[notice,say]=useState(''),[busy,lock]=useState(false)
 async function run(op,args){
  lock(true);say('')
  try{set(await request(op,args));if(op==='save')say('Правила сохранены.')}
  catch{say('Не удалось загрузить или сохранить настройки. Проверьте значения и повторите.')}
  finally{lock(false)}
 }
 return <div className={box}>
  <h2 className="font-bold text-lg">Программа лояльности</h2>
  {!rules?<button disabled={busy} className="secondary-action" onClick={()=>run('settings')}>Настроить программу</button>:
  <form className="grid gap-3" onSubmit={e=>{
    e.preventDefault()
    const f=new FormData(e.currentTarget),args={...Object.fromEntries(f),enabled:f.has('enabled')}
    if(+args.gold<=+args.silver||+args.gold_pct<=+args.silver_pct)return say('Для золота укажите больший порог и большую скидку.')
    run('save',args)
   }}>
   <p>{terms}</p>
   <label><input type="checkbox" name="enabled" defaultChecked={rules.enabled}/> Включить программу для своих событий</label>
   <div className="grid gap-3 md:grid-cols-2">{[['silver','Серебро · баллы',99999],['silver_pct','Скидка серебра, %',49],['gold','Золото · баллы',100000],['gold_pct','Скидка золота, %',50]].map(([key,title,max])=>
    <label key={key} className="workspace-field">{title}<input type="number" required min="1" max={max} name={key} defaultValue={rules[key]}/></label>)}</div>
   <p>Участники оформляют карту на публичной странице организатора. Новые правила действуют для всех карт. Скидка применяется к временной брони вместо промокода. Уже применённая скидка сохраняется до окончания брони.</p>
   <button className="primary-action" disabled={busy}>Сохранить правила</button>
  </form>}
  <span role="status">{notice}</span>
 </div>
}
export function LoyaltyCards(){
 const [items,set]=useState(null),[busy,lock]=useState(false)
 async function load(){
  lock(true)
  try{set(await request('owners'))}catch{set(false)}finally{lock(false)}
 }
 return <div className={box}>
  <button className="secondary-action" disabled={busy} onClick={load}>{items?'Обновить список карт':'Мои карты лояльности'}</button>
  {items===false&&<p>Не удалось загрузить карты. Повторите попытку.</p>}
  {items?.length===0&&<p>Оформить карту можно на странице организатора.</p>}
  {items&&items.map(o=><LoyaltyCard key={o.id} owner={o.id} name={o.name||'Организатор · '+o.id.slice(0,8)} reload={load}/>)}
 </div>
}
export function LoyaltyCard({owner,name,referral,reload}){
 const [card,set]=useState(null),[busy,lock]=useState(false),[notice,say]=useState(''),[confirm,ask]=useState(false)
 async function run(op){
  lock(true);say('')
  try{
   const result=await request(op,{owner,ref:op==='join'?referral:null})
   if(op==='leave'){set(null);ask(false);say('Карта удалена.');reload?.()}
   else set(result)
  }catch{say('Не удалось выполнить действие. Проверьте ссылку и повторите попытку.')}
  finally{lock(false)}
 }
 const url=card?.code?'https://jetona.ru/organizers/'+owner+'?friend='+card.code:''
 const level=card?.points>=card?.gold?'Золото':card?.points>=card?.silver?'Серебро':'Старт'
 return <section className={box}>
  <h3 className="font-bold text-lg">{name||'Карта лояльности'}</h3>
  <button className="inline-action" disabled={busy} onClick={()=>run('card')}>{card?'Обновить карту':'Проверить программу'}</button>
  {card&&!card.enabled&&<p>Программа сейчас выключена.</p>}
  {card?.enabled&&<>
   <p>{terms}</p>
   <p>Серебро от {card.silver} · {card.silver_pct}% скидки. Золото от {card.gold} · {card.gold_pct}% скидки.</p>
   {url?<div className="rounded-2xl bg-[#173d35] text-white p-5 grid gap-3 min-w-0">
    <strong className="text-xl">{level} · {card.points} баллов</strong>
    <p>Скидка {card.pct}% · События {card.visits} · Друзья с входом {card.friends}</p>
    <p>В брони нажмите «Скидка по карте». С промокодом не суммируется.</p>
    <img alt="QR-код приглашения друга" className="w-40 max-w-full rounded-xl" src={promotionQr(url)}/>
    <p>QR-код открывает приглашение для друга. Для входа нужен билет.</p>
    <input className="p-3 text-black rounded-xl min-w-0 w-full" aria-label="Ссылка для друга" readOnly value={url} onFocus={e=>e.target.select()}/>
    <button className="underline" onClick={async()=>{try{await navigator.clipboard.writeText(url);say('Ссылка скопирована.')}catch{say('Скопируйте ссылку из поля вручную.')}}}>Скопировать приглашение</button>
   </div>:<>
    <p>Для расчёта уровня будут учитываться ваши отметки входа. Удаление карты сбросит баллы и связи с друзьями.</p>
    {referral&&<p>При вступлении по этой ссылке друг сможет получить баллы за ваш первый вход.</p>}
    <button className="primary-action" disabled={busy} onClick={()=>run('join')}>{referral?'Вступить по приглашению':'Оформить карту'}</button>
   </>}
  </>}
  {(url||reload)&&(!confirm?<button className="underline" onClick={()=>ask(true)}>Удалить карту</button>:<div>
   <p>Баллы и связи с друзьями будут потеряны. Удалить карту?</p>
   <button className="secondary-action" disabled={busy} onClick={()=>run('leave')}>Да, удалить</button>
   <button className="ml-3 underline" onClick={()=>ask(false)}>Отмена</button>
  </div>)}
  <span role="status">{notice}</span>
 </section>
}

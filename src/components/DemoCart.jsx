import {useEffect,useRef,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'
import JetMark from './JetMark.jsx'
import './DemoCart.css'

const money=value=>Number(value).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
const label=n=>'Ряд '+Math.ceil(n/6)+' · место '+((n-1)%6+1)
const errors={busy:'Место уже занято. Выберите другое.',invalid:'Проверьте количество мест.',changed:'Условия тарифа изменились. Обновите страницу.',expired:'Резерв истёк или отменён.',existing:'На этом событии уже есть резерв.',promo:'Проверьте промокод.',unavailable:'Тариф недоступен. Выберите другой.'}

async function request(action,target,params={}){
  const {data,error}=await supabase.rpc('demo_cart',{action,target,...params})
  if(error||!data?.status)throw new Error()
  return data
}

function Room({tiers,user}){
  const location=useLocation()
  const [tier,choose]=useState(tiers[0].id)
  const [selection,select]=useState([])
  const [coupon,apply]=useState('')
  const [room,show]=useState(null)
  const [notice,notify]=useState('')
  const [busy,lock]=useState(false)
  const [version,refresh]=useState(0)
  const [now,tick]=useState(Date.now)
  const item=tiers.find(t=>t.id===tier)||tiers[0]
  const hold=room?.id
  const limit=Math.min(6,item.perBuyer||6)
  const seats=hold?room.seats:selection
  const promo=hold?room.promo:coupon.trim().toUpperCase()
  const invalid=promo!==''&&promo!=='PAMIR10'
  const price=room?.price??item.price
  const subtotal=price*seats.length
  const total=hold?room.total:Math.round(subtotal*(promo==='PAMIR10'?90:100))/100
  const left=hold?Math.max(0,Math.ceil((room.until-now)/1000)):0
  useEffect(()=>{
    if(!user)return
    let live=true
    request('state',tier).then(data=>{
      if(!live)return
      if(data.status!=='ready'){notify(errors[data.status]||errors.unavailable);return}
      if(data.id&&data.tier!==tier){choose(data.tier);return}
      show({...data,until:Date.now()+data.seconds*1000})
      select(old=>old.filter(n=>!data.occupied.includes(n)))
    }).catch(()=>{if(live)notify('Не удалось загрузить места. Попробуйте обновить.')})
    return ()=>{live=false}
  },[user,tier,version])
  useEffect(()=>{
    if(!hold)return
    const id=setInterval(()=>tick(Date.now()),500)
    return ()=>clearInterval(id)
  },[hold])
  function reload(){
    show(null)
    refresh(v=>v+1)
  }
  async function act(action){
    lock(true)
    notify('')
    try{
      const data=await request(action,tier,hold?{reservation:hold}:{selection,coupon:promo,expected:price})
      if(data.status==='issued'){show(data);return}
      if(data.status==='ready'){tick(Date.now());show({...data,until:Date.now()+data.seconds*1000});return}
      if(data.status==='released'){select([]);apply('')}
      else notify(errors[data.status]||errors.unavailable)
      reload()
    }catch{notify('Нет подтверждения. Обновите места и проверьте «Мои билеты».')}
    finally{lock(false)}
  }
  if(room?.status==='issued')return <div className="grid gap-4" role="status"><strong>Демобилеты сохранены</strong>Деньги не списаны. Для входа эти билеты не подходят.<Link className="cart-main" to="/account?section=tickets">Мои билеты</Link></div>
  return <>
    <p>Учебная схема зала · 30 мест. Без оплаты и бронирования настоящих мест.</p>
    <label>Тариф<select value={tier} disabled={busy||!!hold} onChange={e=>{choose(e.target.value);select([]);notify('');show(null)}}>
      {tiers.map(t=><option key={t.id} value={t.id}>{t.name} · {money(t.price)}</option>)}
    </select></label>
    <div className="cart-stage">СЦЕНА</div>
    <div className="cart-map">{Array.from({length:30},(_,i)=>{
      const n=i+1,chosen=seats.includes(n)
      return <button key={n} aria-label={label(n)} aria-pressed={chosen}
        disabled={busy||!!hold||room?.occupied?.includes(n)||(!chosen&&seats.length>=limit)}
        onClick={()=>select(chosen?seats.filter(s=>s!==n):[...seats,n])}>{i%6+1}</button>
    })}</div>
    <div>Ряды 1–5 от сцены · выбрано {seats.length} из {limit}</div>
    {seats.length>0&&<div>{seats.map(label).join(' / ')}</div>}
    {!hold&&<label>Промокод · PAMIR10 даёт скидку 10 %
      <input placeholder="Введите промокод" maxLength={24} value={coupon} disabled={busy} onChange={e=>apply(e.target.value)}/>
    </label>}
    {invalid&&<div role="alert">{errors.promo}</div>}
    <div className="cart-bill">
      <div>{seats.length} × {money(price)}<span>{money(subtotal)}</span></div>
      {promo==='PAMIR10'&&<div>Скидка 10 %<span>−{money(subtotal-total)}</span></div>}
      <div>Итого<strong>{money(total)}</strong></div>
    </div>
    {notice&&<div role="status">{notice}</div>}
    {!user?<Link className="cart-main" to="/auth" state={{from:location}}>Войти для тестового резерва</Link>:hold?<>

      {left>0?<><div className="cart-clock" role="timer">До снятия резерва {String(Math.floor(left/60)).padStart(2,'0')}:{String(left%60).padStart(2,'0')}</div>
      <button className="cart-main" disabled={busy} onClick={()=>act('confirm')}>Получить демобилеты</button></>:<div>Время резерва истекло</div>}
      <button disabled={busy} onClick={()=>act('release')}>{left?'Снять резерв':'Выбрать заново'}</button>
    </>:<>
      <button className="cart-main" disabled={!room||busy||invalid||!seats.length} onClick={()=>act('reserve')}>Зарезервировать на 15 минут</button>
      <button disabled={busy} onClick={()=>{notify('');reload()}}>Обновить места</button>
    </>}
  </>
}

export default function DemoCart({event,user}){
  const ref=useRef(null)
  const [open,setOpen]=useState(false)
  const tiers=event.tiers.filter(t=>t.price>0&&!t.archived)
  if(!tiers.length)return null
  return <>
    <button className="rsvp-action mb-3" aria-haspopup="dialog" onClick={()=>{setOpen(true);ref.current.showModal()}}>Выбрать места · демо</button>
    <dialog className="jet-cart" aria-label="Тестовая корзина" ref={ref} onClose={()=>setOpen(false)}>
      <div className="cart-body">
        <header><JetMark size={30}/>Тестовая корзина<button aria-label="Закрыть корзину" onClick={()=>ref.current.close()}>×</button></header>
        {open&&<Room key={event.id+(user||'')} tiers={tiers} user={user}/>}
      </div>
    </dialog>
  </>
}

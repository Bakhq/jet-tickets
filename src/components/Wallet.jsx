import PassButtons from './PassButtons.jsx'
import {useEffect,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {useAuth} from '../context/AuthContext.jsx'
import {wallet} from '../lib/demoWallet.js'
import {ticketQrDataUrl} from '../lib/ticketQr.js'
import {downloadTicketPdf} from '../lib/ticketPdf.js'
import JetMark from './JetMark.jsx'

const button='rounded-xl bg-teal text-ink py-3 px-4 font-semibold disabled:opacity-50'
const states={active:'Действителен',cancelled:'Аннулирован',used:'Использован',pending:'Ожидает принятия'}

function Invitation({token}){
  const [copied,setCopied]=useState(false)
  const url='https://jetona.ru/account/?section=tickets#claim='+token
  const text='Вам демоподарок Jetūna · не для входа'
  return <div className="grid gap-3 min-w-0">
    <p>Подарок получит первый, кто войдёт и примет его по ссылке. Отправьте её лично.</p>
    <input className="min-w-0 w-full p-2 rounded-lg bg-white text-ink" aria-label="Одноразовая ссылка" value={url} readOnly onFocus={e=>e.target.select()}/>
    <button type="button" className={button} onClick={async()=>{try{await navigator.clipboard.writeText(url);setCopied(true)}catch{setCopied('manual')}}}>
      {copied==='manual'?'Выделите ссылку и скопируйте вручную':copied?'Ссылка скопирована':'Скопировать ссылку'}</button>
    <div className="flex justify-around font-semibold underline">
      <a target="_blank" rel="noreferrer" href={'https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(text)}>Telegram</a>
      <a target="_blank" rel="noreferrer" href={'https://wa.me/?text='+encodeURIComponent(text+' '+url)}>WhatsApp</a>
    </div>
  </div>
}

export function SaveGift({tier,recipient,message}){
  const {user}=useAuth()
  const [token,setToken]=useState('')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  if(!user||user.is_anonymous)return <p>Для персонального демоподарка войдите в аккаунт до оформления.</p>
  async function save(){
    setBusy(true)
    try{
      const data=await wallet('issue',{target:tier.id,recipient,message})
      if(data.invitation)setToken(data.invitation)
      else setNotice(data.status==='limit'?'Лимит — 10 подарков за сутки.':'Тариф недоступен.')
    }catch{setNotice('Не удалось подтвердить создание. Проверьте раздел «Мои билеты».')}
    finally{setBusy(false)}
  }
  return <section className="grid gap-3 bg-white p-4 rounded-2xl text-sm">
    <h4 className="text-base font-semibold">Персональный демоподарок</h4>
    {token?<Invitation token={token}/>:<>
      <p>Имя и поздравление сохранятся в «Моих билетах» и будут видны получателю после принятия. Используйте вымышленные данные.</p>
      <button type="button" className={button} disabled={busy} onClick={save}>Создать одноразовую ссылку</button>
      <div role="status">{notice}</div>
    </>}
  </section>
}

function Pass({item,onCancel}){
  const [error,setError]=useState('')
  const [confirm,setConfirm]=useState(false)
  const seated=/^Ряд \d+ · место \d+$/.test(item.recipient)
  const date=[item.day,item.time].filter(Boolean).join(' · ')
  async function pdf(){
    try{
      await downloadTicketPdf({demo:true,seated,id:item.code,eventTitle:item.title.slice(0,90),dateLine:date,
        venue:item.venue.slice(0,48),tierLine:item.tier.slice(0,36),buyerName:item.recipient.slice(0,30),
        status:'Демо · не для входа',orderNumber:item.id.slice(0,8)})
    }catch{setError('Не удалось скачать PDF. Попробуйте ещё раз.')}
  }
  return <article className="bg-[#102f2b] text-cream rounded-3xl p-5 grid grid-cols-1 gap-3 text-sm [overflow-wrap:anywhere]">
    <div className="flex gap-2 text-teal font-semibold"><JetMark size={20}/>Jetūna · ДЕМО · НЕ ДЛЯ ВХОДА</div>
    <h4 className="font-semibold text-xl">{item.title}</h4>
    <p>{date} · {item.venue}</p>
    <p>{item.tier} · {states[item.status]}</p>
    <div aria-hidden="true" className="overflow-hidden whitespace-nowrap tracking-[6px] text-teal">{"◇◆◇  ".repeat(18)}</div>
    <p>{seated?'Место':item.mine?'Для вас':'Подарок от вас'} · {item.recipient}</p>
    <p className="whitespace-pre-wrap">{item.message}</p>
    {item.invitation&&<Invitation token={item.invitation}/>}
    {item.code&&<>
      <PassButtons id={item.id}/>
      <img className="mx-auto w-48 max-w-full rounded-xl" src={ticketQrDataUrl(item.code)} alt="QR демобилета"/>
      <code className="text-center select-all">{item.code}</code>
      <button className={button} onClick={pdf}>Скачать PDF</button>
      {error&&<p role="alert">{error}</p>}
    </>}
    {(item.code||item.invitation)&&(confirm?<div className="flex flex-wrap gap-4">
      <button onClick={()=>onCancel(item.id)}>Подтвердить аннулирование</button>
      <button onClick={()=>setConfirm(false)}>Назад</button></div>:
      <button className="underline py-2" onClick={()=>setConfirm(true)}>Аннулировать демобилет</button>)}
  </article>
}

export default function Wallet(){
  const {hash}=useLocation()
  const navigate=useNavigate()
  const token=hash.startsWith('#claim=')?hash.slice(7):''
  const [items,setItems]=useState([])
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [version,refresh]=useState(0)
  useEffect(()=>{
    let live=true
    let latest=0
    const load=()=>{const request=++latest
      return wallet('list').then(rows=>{if(live&&request===latest)setItems(rows)}).catch(()=>{
      if(live&&request===latest){setItems([]);setNotice('Не удалось обновить демобилеты.')}
    })
    }
    load()
    window.addEventListener('focus',load)
    return ()=>{live=false;window.removeEventListener('focus',load)}
  },[version])
  async function update(action,id){
    setBusy(true)
    try{
      const data=await wallet(action,{token:id})
      if(data.status==='claimed')navigate('/account?section=tickets',{replace:true})
      setNotice(({claimed:'Подарок сохранён',cancelled:'Демобилет аннулирован'})[data.status]||'Ссылка или билет уже недоступны.')
    }catch{setNotice('Проверьте ссылку и подключение.')}
    finally{setBusy(false);refresh(v=>v+1)}
  }
  return <section className="grid gap-4 mb-5">
    {token&&<div className="grid gap-3 bg-white rounded-2xl p-4">
      <strong>Вам подарили демобилет</strong>
      <p>Ссылка одноразовая. Подарок сохранится в текущем аккаунте. Для входа на концерт он не подходит.</p>
      <button className={button} disabled={busy} onClick={()=>update('claim',token)}>Принять в мои билеты</button>
    </div>}
    {notice&&<p role="status">{notice}</p>}
    {items.length>0&&<div className="flex justify-between"><strong>Тестовые билеты и подарки</strong><button onClick={()=>refresh(v=>v+1)}>Обновить</button></div>}
    {items.map(item=><Pass key={item.id} item={item} onCancel={id=>update('cancel',id)}/>)}
  </section>
}

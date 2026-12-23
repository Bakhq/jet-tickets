import DemoPayment from './DemoPayment.jsx'
import {useRef,useState} from 'react'

const price=tier=>Number(tier.price).toLocaleString('ru-RU')+' ₽'

export default function GiftDraft({event}){
  const [gift,setGift]=useState(true)
  const [payment,setPayment]=useState(false)
  const dialog=useRef(null)
  const [recipient,setRecipient]=useState('')
  const [message,setMessage]=useState('')
  const [choice,setChoice]=useState('')
  const tiers=event.tiers.filter(t=>t.price>0)
  const selected=tiers.find(t=>t.id===choice)||tiers[0]
  if(!selected)return null
  function reset(){
    setPayment(false)
    setRecipient('')
    setMessage('')
    setChoice('')
  }
  function start(asGift){
    reset()
    setGift(asGift)
    dialog.current.showModal()
  }
  return <>
    <button type="button" className="rsvp-secondary mt-4" aria-haspopup="dialog" onClick={()=>start(false)}>Тестовая покупка</button>
    <button type="button" className="rsvp-action my-4" aria-haspopup="dialog"
      onClick={()=>start(true)}>Подарить билет</button>
    <dialog ref={dialog} onClose={reset} aria-labelledby="gift-heading"
      className="m-auto w-[min(94vw,480px)] max-h-[90dvh] rounded-3xl bg-cream text-ink p-5 sm:p-7 backdrop:bg-black/60 overflow-y-auto overscroll-contain">
      {payment?<DemoPayment event={event} tier={selected} recipient={gift?recipient.trim():''} message={message.trim()}
        back={()=>setPayment(false)} close={()=>dialog.current.close()}/>:<>
      <div className="flex items-center justify-between gap-2">
        <h3 id="gift-heading" className="text-xl font-semibold">{gift?'Черновик подарка':'Тестовая покупка'}</h3>
        <button type="button" aria-label="Закрыть черновик" className="size-11 text-2xl" onClick={()=>dialog.current.close()}>×</button>
      </div>
      <div className="text-sm mb-4">{gift?'Покупка в подарок пока недоступна. Используйте вымышленное имя.':'Покупка для себя без списания денег.'} При закрытии черновик удалится.</div>
      <div className="grid gap-3 text-sm font-medium">
        <label>Тариф для одного билета
          <select className="block w-full min-w-0 bg-white rounded-xl p-3 mt-1 text-base" value={selected.id} onChange={e=>setChoice(e.target.value)}>
            {tiers.map(t=><option key={t.id} value={t.id}>{t.name} · {price(t)}</option>)}
          </select>
        </label>
        {gift&&<><label>Кому
          <input autoComplete="off" className="block w-full bg-white rounded-xl p-3 mt-1 text-base" maxLength={50} placeholder="Имя получателя"
            value={recipient} onChange={e=>setRecipient(e.target.value)}/>
        </label>
        <label>Поздравление
          <textarea autoComplete="off" className="block w-full bg-white rounded-xl p-3 mt-1 text-base" rows={2} maxLength={240}
            placeholder="Напишите несколько тёплых слов" value={message} onChange={e=>setMessage(e.target.value)}/>
        </label></>}
      </div>
      <section aria-label={gift?'Предпросмотр подарка':'Предпросмотр заказа'} className="mt-4 rounded-2xl bg-[#102f2b] text-cream p-5 [overflow-wrap:anywhere]">
        <div className="flex items-center justify-between gap-2"><img src="/favicon.svg" width="48" height="48" alt="Jetūna"/><span className="text-teal text-sm">Черновик · не для входа</span></div>
        {recipient.trim()&&<div className="mt-3 text-lg font-semibold">{recipient.trim()}</div>}
        {message.trim()&&<div className="whitespace-pre-wrap mt-2">{message.trim()}</div>}
        <div className="border-t border-white/25 mt-4 pt-4 font-semibold text-lg">{event.title}</div>
        <div className="text-sm mt-1">{[event.date,event.time,event.city,event.venue,event.address].filter(Boolean).join(' · ')}</div>
        <div className="text-teal mt-3">{selected.name} · {price(selected)}</div>
      </section>
      {gift&&!recipient.trim()&&<div className="text-sm mt-3">Укажите имя для тестового подарка.</div>}
      <button type="button" disabled={gift&&!recipient.trim()} className="mt-3 w-full rounded-xl bg-teal text-ink py-3 font-semibold disabled:opacity-50" onClick={()=>{dialog.current.scrollTop=0;setPayment(true)}}>К тестовой оплате</button>
      <button type="button" className="mt-3 w-full rounded-xl border border-border-2 py-3" onClick={reset}>Очистить черновик</button>
      </>}
    </dialog>
  </>
}

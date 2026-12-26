import {useAuth} from '../context/AuthContext.jsx'
import {SaveGift} from "./Wallet.jsx"
import {DemoGiftLink} from './DemoGiftLink.jsx'
import {useState} from 'react'

const primary='w-full rounded-xl bg-[#103934] text-white py-3 px-3 font-semibold'
const secondary='w-full rounded-xl border border-border-2 py-3 px-3 font-medium'

// Payment is simulated locally. Saving a gift requires a separate explicit action.
export default function DemoPayment({event,tier,recipient,message,back,close,receiving=false}){
  const [step,setStep]=useState(receiving?'received':'checkout')
  const gift=Boolean(recipient)
  const {user}=useAuth()
  const amount=Number(tier.price).toLocaleString('ru-RU')+' ₽'
  const paying=step==='checkout'||step==='declined'
  const title={
    checkout:'Тестовая оплата',declined:'Платёж отклонён · тест',
    paid:'Тестовая оплата прошла',received:'Вам подарок',ticket:'Демонстрационный билет',
    used:'Тестовый проход отмечен',repeat:'Повторный проход запрещён'
  }[step]
  return <div className="grid gap-4 [overflow-wrap:anywhere]">
    <div className="flex items-center justify-between gap-2">
      <h3 id={receiving?'demo-heading':'gift-heading'} role="status" className="text-xl font-semibold">{title}</h3>
      <button type="button" className="size-11 shrink-0 text-2xl" aria-label="Закрыть демо" onClick={close}>×</button>
    </div>
    <div className="rounded-2xl bg-[#102f2b] text-cream p-5">
      <div className="text-teal text-sm font-semibold">ДЕМО · НЕ ДЛЯ ВХОДА</div>
      {gift&&<div className="mt-4 font-medium">{recipient}</div>}
      {gift&&message&&<div className="whitespace-pre-wrap mt-1">{message}</div>}
      <div className="mt-4 text-xl font-semibold">{event.title}</div>
      <div className="mt-1 text-sm">{[event.date,event.time,event.city,event.venue,event.address].filter(Boolean).join(' · ')}</div>
      <div className="mt-4 pt-3 border-t border-white/30">{tier.name} · 1 билет</div>
      {(paying||step==='paid')&&<div className="text-2xl text-teal font-semibold">{amount}</div>}
    </div>
    <div className="text-sm">Деньги не списываются. Заказ и бронь не создаются. {gift?'Подарок не отправляется. ':''}При закрытии удалится только черновик.</div>
    {paying&&<>
      <button type="button" className={primary} onClick={()=>setStep('paid')}>{step==='declined'?'Повторить тест':'Оплатить в демо'} · {amount}</button>
      {step==='checkout'&&<button type="button" className={secondary} onClick={()=>setStep('declined')}>Имитировать отказ банка</button>}
      <button type="button" className={secondary} onClick={back}>Вернуться к выбору</button>
    </>}
    {step==='paid'&&gift&&<><SaveGift tier={tier} recipient={recipient} message={message}/>{(!user||user.is_anonymous)&&<DemoGiftLink event={event} tier={tier}/>}</>}
    {step==='paid'&&<button type="button" className={primary} onClick={()=>setStep(gift?'received':'ticket')}>{gift?'Посмотреть как получатель':'Открыть демобилет'}</button>}
    {step==='received'&&<button type="button" className={primary} onClick={()=>setStep('ticket')}>Принять подарок в демо</button>}
    {step==='ticket'&&<button type="button" className={primary} onClick={()=>setStep('used')}>Имитировать проход</button>}
    {step==='used'&&<button type="button" className={secondary} onClick={()=>setStep('repeat')}>Проверить повторный проход</button>}
    {!paying&&<button type="button" className={secondary} onClick={close}>Завершить демо</button>}
  </div>
}

import {useEffect,useRef} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import DemoPayment from './DemoPayment.jsx'

const prefix='#demo-gift='

export function DemoRecipient({event}){
  const {hash,pathname,search}=useLocation()
  const navigate=useNavigate()
  const ref=useRef(null)
  const requested=hash.startsWith(prefix)
  const tier=event.tiers.find(t=>t.price>0&&hash===prefix+encodeURIComponent(t.id))
  useEffect(()=>{
    const dialog=ref.current
    if(!requested||!dialog)return
    dialog.showModal()
    return ()=>dialog.close()
  },[requested,hash])
  if(!requested)return null
  const close=()=>navigate({pathname,search,hash:''},{replace:true})
  return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} aria-label="Демоподарок"
    className="m-auto w-[min(94vw,480px)] max-h-[90dvh] rounded-3xl bg-cream text-ink p-5 sm:p-7 backdrop:bg-black/60 overflow-y-auto">
    {tier?<DemoPayment key={hash} event={event} tier={tier} receiving close={close}/>:
      <div>Тариф для демонстрации недоступен.<button className="block mt-4 underline" type="button" onClick={close}>К событию</button></div>}
  </dialog>
}

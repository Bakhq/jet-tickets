import {useAuth} from '../context/AuthContext.jsx'
import {supabase} from '../lib/supabaseClient.js'
import {useEffect,useState} from 'react'
import {useLocation,useNavigate,Link} from 'react-router-dom'
import {postNative} from '../lib/mini.js'
import {useLanguage} from '../lib/language.js'

export default function MiniControls(){
  const {pathname}=useLocation()
  const navigate=useNavigate()
  const {lang}=useLanguage()
  const visible=pathname!=='/'
  useEffect(()=>{
    postNative('web_app_ready')
    postNative('web_app_expand')
    return ()=>postNative('web_app_setup_back_button',{is_visible:false})
  },[])
  useEffect(()=>{
    const receiveEvent=type=>{
      if(type==='back_button_pressed'&&visible){
        if(window.history.state?.idx>0)navigate(-1)
        else navigate('/',{replace:true})
      }
    }
    const hooks={TelegramGameProxy_receiveEvent:receiveEvent,TelegramGameProxy:{receiveEvent},Telegram:{WebView:{receiveEvent}}}
    for(const [key,value] of Object.entries(hooks))if(!(key in window))window[key]=value
    postNative('web_app_setup_back_button',{is_visible:visible})
    return ()=>{
      for(const [key,value] of Object.entries(hooks))if(window[key]===value)delete window[key]
    }
  },[visible,navigate])
  const tj=lang==='tg'
  return <><nav className="flex items-center justify-between bg-[#063f36] text-sm font-semibold px-4 py-3">
    <Link style={{color:'#fff'}} to="/">{visible?'← ':''}Jetūna</Link>
    <Link style={{color:'#fff'}} to="/catalog">{tj?'Эълонҳо':'Афиша'}</Link>
    <Link style={{color:'#91f7df'}} to="/account?section=tickets">{tj?'Чиптаҳои ман':'Мои билеты'}</Link>
  </nav>{pathname==='/account'&&<Consent tj={tj}/>}</>
}

function Consent({tj}){
  const {session,isAdmin}=useAuth()
  const uid=session?.user?.id
  const [allowed,setAllowed]=useState(null)
  const [error,setError]=useState(false)
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let live=true
    if(uid&&!isAdmin)supabase.rpc('mini_consent',{}).then(({data})=>{
      if(live)setAllowed(data)
    })
    return ()=>{live=false}
  },[uid,isAdmin])
  if(!uid||isAdmin||typeof allowed!=='boolean')return null
  async function toggle(){
    setBusy(true)
    try{
      const {data}=await supabase.rpc('mini_consent',{enabled:!allowed})
      if(data===allowed||typeof data!=='boolean')throw Error()
      setAllowed(data)
      if(data)localStorage.setItem('jetuna:mini-account',uid)
      else localStorage.removeItem('jetuna:mini-account')
      setError(false)
    }catch{setError(true)}finally{setBusy(false)}
  }
  return <div className="text-center p-2 text-sm">
    <button className="underline" disabled={busy} onClick={toggle}>{allowed?(tj?'Хомӯш кардани вуруди худкор':'Отключить автовход через Telegram'):(tj?'Вуруди худкор дар ин дастгоҳ':'Включить автовход через Telegram на этом устройстве')}</button>
    {error&&<p role="alert">{tj?'Амал иҷро нашуд':'Не удалось изменить настройку. Проверьте доступ и двухфакторную защиту.'}</p>}
  </div>
}

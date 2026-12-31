import {useEffect} from 'react'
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
  return <nav className="flex items-center justify-between bg-[#063f36] text-sm font-semibold px-4 py-3">
    <Link style={{color:'#fff'}} to="/">{visible?'← ':''}Jetūna</Link>
    <Link style={{color:'#fff'}} to="/catalog">{tj?'Эълонҳо':'Афиша'}</Link>
    <Link style={{color:'#91f7df'}} to="/account?section=tickets">{tj?'Чиптаҳои ман':'Мои билеты'}</Link>
  </nav>
}

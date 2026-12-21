import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import {installAvailable,subscribeInstall,requestInstall} from '../lib/pwa.js'
export default function Install(){
 const [available,setAvailable]=useState(installAvailable),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
 const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
 useEffect(()=>subscribeInstall(()=>setAvailable(installAvailable())),[])
 async function install(){setBusy(true);try{const result=await requestInstall();if(result?.outcome==='accepted')setNotice('Браузер принял запрос на установку.');else if(result?.outcome==='dismissed')setNotice('Установка отменена.')}catch{setNotice('Установите Jetūna через меню браузера.')}finally{setBusy(false)}}
 return <div className="jet-discovery min-h-screen flex flex-col"><Header/><main className="discovery-section catalog-main flex-1"><Link className="breadcrumb" to="/">Главная /</Link><section className="community-hero"><div><img src="/pwa/icon-192.png" alt="Jetūna" width="70" height="70" className="rounded-2xl mb-4"/><h1>Jetūna всегда под рукой</h1><p>Добавьте афишу памирского сообщества на главный экран смартфона — без магазина приложений.</p></div>{standalone?<p>Вы уже открыли приложение.</p>:available?<button className="primary-action" disabled={busy} onClick={install}>Установить Jetūna</button>:<Link className="primary-action" to="/catalog">Открыть афишу ↗</Link>}</section>
 {notice&&<p role="status" className="mt-4">{notice}</p>}
 <div className="community-grid mt-8"><article className="review-row"><h2 className="text-xl font-semibold">iPhone и iPad</h2><p className="mt-2">Откройте Jetūna в Safari, нажмите «Поделиться», затем «На экран Домой».</p></article><article className="review-row"><h2 className="text-xl font-semibold">Android и компьютер</h2><p className="mt-2">В Chrome или другом поддерживаемом браузере откройте меню и выберите «Установить приложение» или «Добавить на главный экран».</p></article></div><p className="text-sm text-muted mt-5">Для актуальной афиши, регистрации и личного кабинета требуется интернет. Офлайн доступна только страница с уведомлением о потере соединения.</p>
 </main><Footer/></div>
}

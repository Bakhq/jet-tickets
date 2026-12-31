import {useLanguage} from '../lib/language.js'
import {useState,useSyncExternalStore} from 'react'
import {Link} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import {installAvailable,appInstalled,subscribeInstall,requestInstall} from '../lib/pwa.js'
const installState=()=>appInstalled()?'installed':installAvailable()?'available':'manual'
export default function Install(){
 const {t}=useLanguage()

 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const state=useSyncExternalStore(subscribeInstall,installState)
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
 async function install(){
  setBusy(true);setNotice('')
  try{
   const result=await requestInstall()
   if(result?.outcome==='accepted')setNotice('Браузер принял запрос на установку.')
   else if(result?.outcome==='dismissed')setNotice('Установка отменена. Вы можете установить Jetūna через меню браузера.')
   else setNotice('Установите Jetūna через меню браузера.')
  }catch{setNotice('Установите Jetūna через меню браузера.')}finally{setBusy(false)}
 }
 return <div className="jet-discovery min-h-screen flex flex-col"><Header/><main className="discovery-section catalog-main flex-1">
  <Link className="breadcrumb" to="/">{t("Главная /")}</Link>
  <section className="community-hero jet-install-hero">
   <div><img src="/pwa/icon-192.png" alt="Jetūna" width="76" height="76" className="rounded-2xl mb-4"/><h1>{t("Jetūna всегда под рукой")}</h1><p>{t("Добавьте афишу на главный экран смартфона — без магазина приложений.")}</p></div>
   {state==='installed'?<div><p role="status">{t("Jetūna установлена.")}</p><Link className="primary-action mt-3" to="/catalog">{t("Открыть афишу ↗")}</Link></div>:state==='available'?<button className="primary-action" disabled={busy} onClick={install}>{busy?t('Подождите…'):t('Установить Jetūna')}</button>:<a className="primary-action" href="#install-instructions">{apple?t('Установка на iPhone и iPad ↓'):t('Как установить ↓')}</a>}
  </section>
  {notice&&state!=='installed'&&<p role="status" className="mt-4">{t(notice)}</p>}
  {state!=='installed'&&<div id="install-instructions" className="community-grid mt-8 scroll-mt-6">
   <article className="review-row"><h2 className="text-xl font-semibold">{t("iPhone и iPad")}</h2><ol className="mt-3 list-decimal pl-5 space-y-2"><li>{t("Откройте jetona.ru в Safari.")}</li><li>{t("Нажмите «Поделиться».")}</li><li>{t("Выберите «На экран Домой» и подтвердите добавление.")}</li></ol></article>
   <article style={{order:apple?0:-1}} className="review-row"><h2 className="text-xl font-semibold">{t("Android и компьютер")}</h2><ol className="mt-3 list-decimal pl-5 space-y-2"><li>{t("Откройте jetona.ru в Chrome или другом поддерживаемом браузере.")}</li><li>{t("В меню браузера выберите «Установить приложение» или «Добавить на главный экран».")}</li></ol></article>
  </div>}
  <p className="text-sm text-muted-2 mt-5">{t("Для актуальной афиши, регистрации и личного кабинета требуется интернет. После загрузки афиши без сети доступны поиск и расписание до 200 событий в течение семи дней. Билеты и данные профиля в эту копию не входят.")}</p>
 </main><Footer/></div>
}

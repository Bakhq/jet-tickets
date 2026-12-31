import {useLanguage} from '../lib/language.js'
import {Link} from 'react-router-dom'
import Header from '../components/Header.jsx'
import {Footer} from '../components/Footer.jsx'
import SavedCommunity from '../components/SavedCommunity.jsx'
import {useAuth} from '../context/AuthContext.jsx'
export default function Favorites(){
 const {t}=useLanguage()
 const {user,loading}=useAuth(),uid=user?.is_anonymous?null:user?.id
 return <div className="jet-discovery min-h-screen flex flex-col"><Header active="favorites"/><main className="discovery-section catalog-main flex-1"><Link className="breadcrumb" to="/">{t('Главная')} /</Link><div className="section-heading"><div><h1>{t('Избранное')}</h1><p>{t('События, которые вы хотите сохранить.')}</p></div>{!uid&&!loading&&<Link className="secondary-action" to="/auth" state={{from:{pathname:'/favorites'}}}>{t('Войти')}</Link>}</div>{loading?<p role="status">{t('Загрузка…')}</p>:<SavedCommunity key={uid||'guest'} uid={uid}/>}</main><Footer/></div>
}

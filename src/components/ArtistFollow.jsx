import { useLanguage } from '../lib/language.js'
import {useEffect,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {useAuth} from '../context/AuthContext.jsx'
import {listSaved,changeSaved} from '../lib/community.js'
export default function ArtistFollow({artist}){
  const {t} = useLanguage()

 const {user,loading}=useAuth(),location=useLocation()
 const uid=user&&!user.is_anonymous?user.id:null
 const [saved,setSaved]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{let active=true;setSaved(null);setBusy(false);setError(false);if(uid)listSaved('artists',uid).then(ids=>{if(active)setSaved(ids.includes(artist.slug))}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[uid,artist.slug,retry])
 async function toggle(){if(!uid||saved===null||busy)return;setBusy(true);setError(false);try{await changeSaved('artists',uid,artist.slug,!saved);setRetry(v=>v+1)}catch{setError(true);setBusy(false)}}
 if(loading)return null
 if(!uid)return <Link className="secondary-action" to="/auth" state={{from:location}}>{t('Войти и подписаться')}</Link>
 return <div><button className="secondary-action" disabled={busy||saved===null} aria-pressed={saved===true} onClick={toggle}>{saved?t('Отписаться от артиста'):t('Подписаться на артиста')}</button>{error&&<p role="alert" className="text-sm mt-2">{t('Не удалось обновить подписку.')} <button onClick={()=>setRetry(v=>v+1)}>{t('Повторить')}</button></p>}</div>
}

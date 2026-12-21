import {useEffect,useState} from 'react'
import {changeSaved,listSaved,localFavorites,setLocalFavorite} from '../lib/community.js'
import {useAuth} from '../context/AuthContext.jsx'
export default function FavoriteButton({event,onMessage}){
 const {user,loading}=useAuth(),uid=user?.is_anonymous?null:user?.id
 const [saved,setSaved]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 useEffect(()=>{let active=true;setSaved(null);setError(false);if(loading)return;if(!uid)setSaved(localFavorites().has(event.id));else listSaved('favorites',uid).then(ids=>{if(active)setSaved(ids.includes(event.dbId))}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[uid,loading,event.dbId,event.id])
 async function toggle(){if(busy||loading||saved===null)return;setBusy(true);try{const next=!saved;if(uid){await changeSaved('favorites',uid,event.dbId,next);setSaved((await listSaved('favorites',uid)).includes(event.dbId))}else{setLocalFavorite(event.id,next);setSaved(next)}onMessage(next?'Добавлено в избранное':'Убрано из избранного')}catch{onMessage('Не удалось сохранить избранное. Попробуйте ещё раз.')}finally{setBusy(false)}}
 return <button type="button" className={`w-9 h-9 sm:w-11 sm:h-11 rounded-[10px] border flex items-center justify-center transition-colors disabled:opacity-50 ${saved?'bg-teal border-teal':'border-white/[0.14] hover:bg-white/[0.06]'}`} disabled={loading||busy||saved===null||event.status!=='active'} aria-label={error?'Избранное недоступно':saved?'Убрать из избранного':'В избранное'} aria-pressed={!!saved} onClick={toggle}>
 <svg width="16" height="16" viewBox="0 0 24 24" fill={saved?'#0B0A0D':'none'}><path d="M12 21 C12 21 4 15.5 4 9.5 C4 6.5 6.2 4.5 9 4.5 C10.5 4.5 11.6 5.2 12 6.2 C12.4 5.2 14 4.5 15 4.5 C17.8 4.5 20 6.5 20 9.5 C20 15.5 12 21 12 21 Z" stroke={saved?'#0B0A0D':'#F5F3EF'} strokeWidth="1.5" strokeLinejoin="round"/></svg></button>
}

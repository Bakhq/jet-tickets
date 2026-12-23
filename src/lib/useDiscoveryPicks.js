import {useEffect,useState} from 'react'
import {useAuth} from '../context/AuthContext.jsx'
import {listPublicOrganizers,listSaved,localFavorites} from './community.js'
import {audienceFeed} from './audience.js'

export function useDiscoveryPicks(events,artists,links,filtered){
  const {user,loading}=useAuth()
  const uid=user?.is_anonymous?null:user?.id
  const [savedFor,setPreferences]=useState(null)
  useEffect(()=>{
    if(loading)return
    let active=true
    const saved=uid?Promise.all([listSaved('favorites',uid),listSaved('artists',uid),listSaved('follows',uid),listPublicOrganizers()])
      :Promise.resolve([events.filter(e=>localFavorites().has(e.id)).map(e=>e.dbId),[],[],[]])
    saved.then(([favorites,artistIds,organizerIds,organizers])=>{
      if(active)setPreferences({uid,favorites,artistIds,organizerIds,organizers})
    }).catch(()=>{if(active)setPreferences(null)})
    return ()=>{active=false}
  },[uid,loading,events])
  const preferences=!loading&&savedFor?.uid===uid?savedFor:null
  const picks=preferences?audienceFeed({...preferences,events,artists,links,reads:[]}).recommendations:[]
  const ids=picks.map(e=>e.dbId).filter(id=>filtered.some(e=>e.dbId===id))
  return ids
}

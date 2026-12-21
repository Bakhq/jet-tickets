import {supabase} from './supabaseClient.js'
import {listSaved} from './community.js'
import {listPublicOrganizers} from './community.js'
import {listEvents} from './api.js'
import {listArtists,listArtistLinks} from './culture.js'
import {dateKey} from './discovery.js'
export function audienceFeed({events,artists,links,artistIds,organizerIds,organizers,favorites,reads},today=dateKey()){
 const published=new Set(artists.filter(a=>a.published).map(a=>a.slug))
 const followed=new Set(artistIds.filter(id=>published.has(id)))
 const orgs=new Set(organizers.filter(o=>o.published&&organizerIds.includes(o.organizer_id)).map(o=>o.organizer_id))
 const favoriteIds=new Set(favorites)
 const categories=new Set(events.filter(e=>e.status==='active'&&favoriteIds.has(e.dbId)).map(e=>e.category))
 const readSet=new Set(reads.map(r=>r.event_id+':'+r.revision))
 const relevant=(e)=>links.some(l=>l.event_id===e.dbId&&followed.has(l.artist_slug))
 const future=events.filter(e=>e.status==='active'&&e.rawDate>=today)
 const notifications=future.filter(e=>relevant(e)||orgs.has(e.organizerId)).map(e=>({...e,read:readSet.has(e.dbId+':'+e.moderationRevision)}))
 const recommendations=future.filter(e=>!favoriteIds.has(e.dbId)).map(e=>({event:e,score:(relevant(e)?4:0)+(orgs.has(e.organizerId)?3:0)+(categories.has(e.category)?1:0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.event.rawDate.localeCompare(b.event.rawDate)).slice(0,6).map(x=>x.event)
 return {notifications,recommendations}
}
export async function listAudience(uid){
 const [events,artists,links,artistIds,organizerIds,organizers,favorites,result]=await Promise.all([listEvents(),listArtists(),listArtistLinks(),listSaved('artists',uid),listSaved('follows',uid),listPublicOrganizers(),listSaved('favorites',uid),supabase.from('event_notification_reads').select('event_id,revision').eq('user_id',uid)])
 if(result.error)throw result.error
 return audienceFeed({events,artists,links,artistIds,organizerIds,organizers,favorites,reads:result.data||[]})
}
export async function markNotification(event){
 const {error}=await supabase.from('event_notification_reads').insert({event_id:event.dbId,revision:event.moderationRevision})
 if(error&&error.code!=='23505')throw error
}

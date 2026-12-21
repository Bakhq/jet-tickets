import {supabase} from './supabaseClient.js'
import {dateKey} from './discovery.js'
export async function platformStats(){const {data,error}=await supabase.rpc('admin_platform_stats');if(error)throw error;return data}
export async function listModerationEvents(){const {data,error}=await supabase.from('events').select('id,slug,title,category,event_date,event_time,city,venue,address,description,age_rating,cover_image_url,free_registration_enabled,status,moderation_note,moderation_revision').eq('status','pending_review').order('created_at',{ascending:true});if(error)throw error;return data||[]}
export async function decideEvent(event,status,note=''){
 if(!['active','rejected'].includes(status))throw Error('Invalid decision')
 const {data,error}=await supabase.from('events').update({status,moderation_note:status==='rejected'?note.trim():''}).eq('id',event.id).eq('status','pending_review').eq('moderation_revision',event.moderation_revision).select('id').maybeSingle()
 if(error||!data)throw error||Error('Заявка была изменена. Обновите список.')
}
export async function recordEventView(event){
 if(!event?.dbId||event.status!=='active'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return
 const k='jetuna:view:'+dateKey()+':'+event.dbId
 try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1')}catch{return}
 try{const {error}=await supabase.rpc('record_event_view',{p_event_id:event.dbId});if(error)throw error}catch{try{sessionStorage.removeItem(k)}catch{}}
}

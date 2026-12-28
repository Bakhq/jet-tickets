import {channelFrom} from './channels.js'
import {supabase} from './supabaseClient.js'
import {dateKey} from './discovery.js'
export async function platformStats(){const {data,error}=await supabase.rpc('admin_platform_stats');if(error)throw error;return data}
export async function listModerationEvents(){const {data,error}=await supabase.from('events').select('id,slug,title,category,event_date,event_time,city,venue,address,description,age_rating,cover_image_url,free_registration_enabled,status,holds_enabled,seat_columns,seat_aisle,tier_plan,publish_at,price_requests,moderation_note,moderation_revision').eq('status','pending_review').order('created_at',{ascending:true});if(error)throw error;return data||[]}
// Read only active/upcoming and pending event pricing; RLS decides access to nonpublic tiers.
export async function listPriceEvents(){
 const {data,error}=await supabase.from('events').select('id,title,city,slug,event_date,status,free_registration_enabled,moderation_revision,ticket_tiers(id,name,price,sold,capacity,sort_order,archived)').in('status',['active','pending_review']).gte('event_date',dateKey()).order('event_date',{ascending:true})
 if(error)throw error
 return data||[]
}
export async function setAdminTicketPrice(event,tier,price){
 if(!Number.isSafeInteger(price)||price<1||price>1000000)throw Error('Invalid price')
 const {data,error}=await supabase.rpc('admin_set_ticket_price',{p_event_id:event.id,p_tier_id:tier?.id??null,p_price:price,p_expected_revision:event.moderation_revision,p_expected_price:tier?.price??null})
 if(error)throw error
 return data
}
export async function decideEvent(event,status,note=''){
 if(status==='active'&&event.tier_plan?.length){
   const {data,error}=await supabase.rpc('approve_tier_plan',{event_arg:event.id,revision_arg:event.moderation_revision})
   if(error||data!==true)throw error||Error('Не удалось утвердить тарифы')
   return
 }
 if(!['active','rejected'].includes(status))throw Error('Invalid decision')
 const {data,error}=await supabase.from('events').update({status,moderation_note:status==='rejected'?note.trim():''}).eq('id',event.id).eq('status','pending_review').eq('moderation_revision',event.moderation_revision).select('id').maybeSingle()
 if(error||!data)throw error||Error('Заявка была изменена. Обновите список.')
}
export async function recordEventView(event){
 if(!event?.dbId||event.status!=='active'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return
 const k='jetuna:view:'+dateKey()+':'+event.dbId
 try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1')}catch{return}
 const source=channelFrom(window.location.search)
 try{
   const args={p_event_id:event.dbId}
   const {error}=source
     ?await supabase.rpc('record_channel_view',{...args,p_source:source})
     :await supabase.rpc('record_event_view',args)
   if(error)throw error
 }catch{try{sessionStorage.removeItem(k)}catch{}}
}


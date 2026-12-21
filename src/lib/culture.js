import {supabase} from './supabaseClient.js'
const artistFields='slug,display_name,description,published'
export async function listArtists(admin=false){
 let q=supabase.from('artists').select(artistFields).order('display_name')
 if(!admin)q=q.eq('published',true)
 const {data,error}=await q;if(error)throw error;return data||[]
}
export async function getArtist(slug){const {data,error}=await supabase.from('artists').select(artistFields).eq('slug',slug).eq('published',true).maybeSingle();if(error)throw error;return data}
export async function listArtistLinks(){const {data,error}=await supabase.from('artist_events').select('artist_slug,event_id');if(error)throw error;return data||[]}
export async function saveArtist(artist,exists){const values={display_name:artist.display_name.trim(),description:artist.description.trim(),published:artist.published};const q=exists?supabase.from('artists').update(values).eq('slug',artist.slug):supabase.from('artists').insert({...values,slug:artist.slug});const {error}=await q;if(error)throw error}
export async function changeArtistEvent(slug,id,add){const q=add?supabase.from('artist_events').insert({artist_slug:slug,event_id:id}):supabase.from('artist_events').delete().eq('artist_slug',slug).eq('event_id',id);const {error}=await q;if(error&&!(add&&error.code==='23505'))throw error}
export async function listReviews(uid){let q=supabase.from('organizer_review_requests').select('id,organizer_id,public_name,description,status,created_at').order('created_at',{ascending:false});if(uid)q=q.eq('organizer_id',uid);const {data,error}=await q;if(error)throw error;return data||[]}
export async function submitReview(name,description){const {error}=await supabase.from('organizer_review_requests').insert({public_name:name.trim(),description:description.trim()});if(error)throw error}
export async function decideReview(id,status){const {data,error}=await supabase.from('organizer_review_requests').update({status}).eq('id',id).eq('status','pending').select('id').maybeSingle();if(error||!data)throw error||new Error('Already reviewed')}

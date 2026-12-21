import { supabase } from './supabaseClient.js'

const PUBLIC_FIELDS='organizer_id,display_name,bio,city,published'
export async function listPublicOrganizers() {
  const {data,error}=await supabase.from('organizer_public_profiles').select(PUBLIC_FIELDS).eq('published',true).order('display_name')
  if(error)throw error
  return data||[]
}
export async function getOrganizerProfile(id, own=false) {
  let query=supabase.from('organizer_public_profiles').select(PUBLIC_FIELDS).eq('organizer_id',id)
  if(!own)query=query.eq('published',true)
  const {data,error}=await query.maybeSingle()
  if(error)throw error
  return data
}
export async function saveOrganizerProfile(uid,profile,exists) {
  const values={display_name:profile.display_name.trim(),city:profile.city.trim(),bio:profile.bio.trim(),published:profile.published===true}
  const query=exists?supabase.from('organizer_public_profiles').update(values).eq('organizer_id',uid):supabase.from('organizer_public_profiles').insert({...values,organizer_id:uid})
  const {data,error}=await query.select(PUBLIC_FIELDS).single()
  if(error)throw error
  return data
}
const MODELS={artists:{table:'artist_follows',key:'artist_slug'},favorites:{table:'event_favorites',key:'event_id'},follows:{table:'organizer_follows',key:'organizer_id'}}
export async function listSaved(kind,uid) {
  const {table,key}=MODELS[kind]
  const {data,error}=await supabase.from(table).select(key).eq('user_id',uid).order('created_at',{ascending:false})
  if(error)throw error
  return (data||[]).map(row=>row[key])
}
export async function changeSaved(kind,uid,id,save) {
  const {table,key}=MODELS[kind]
  const query=save?supabase.from(table).insert({[key]:id}):supabase.from(table).delete().eq('user_id',uid).eq(key,id)
  const {error}=await query
  if(error&&!(save&&error.code==='23505'))throw error
}
export function localFavorites() {
  try {const ids=JSON.parse(localStorage.getItem('jetuna:favorites')||'[]');return new Set(Array.isArray(ids)?ids.filter(x=>typeof x==='string'):[])}catch{return new Set()}
}
export function setLocalFavorite(slug,save) {
  const set=localFavorites()
  if(save)set.add(slug);else set.delete(slug)
  localStorage.setItem('jetuna:favorites',JSON.stringify([...set]))
}

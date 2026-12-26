import {supabase} from './supabaseClient.js'

export async function wallet(action,params={}){
  const {data,error}=await supabase.rpc('demo_wallet',{action,...params})
  if(error||!data||(['events','list'].includes(action)&&!Array.isArray(data)))throw new Error('Сервис демобилетов временно недоступен')
  return data
}

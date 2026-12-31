import {consumeLaunch} from './mini.js'
import {supabase} from './supabaseClient.js'

export async function resume(){
  const raw=consumeLaunch()
  if(!raw)return
  const account=localStorage.getItem('jetuna:mini-account')
  if(!account)return
  const ac=new AbortController()
  const timer=setTimeout(()=>ac.abort(),4500)
  try{
    if((await supabase.auth.getSession()).data.session)return
    const res=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/mini-login',{
      method:'POST',signal:ac.signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({raw,account})
    })
    if(!res.ok)return
    const {token_hash}=await res.json()
    if(token_hash&&!ac.signal.aborted&&localStorage.getItem('jetuna:mini-account')===account&&!(await supabase.auth.getSession()).data.session){
      await supabase.auth.verifyOtp({token_hash,type:'email'})
    }
  }finally{clearTimeout(timer)}
}

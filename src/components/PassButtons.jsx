import {useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

// Only enable providers once the matching signing service is configured.
const endpoint=import.meta.env.VITE_PASS_ENDPOINT
const providers=(import.meta.env.VITE_PASS_PROVIDERS||'').split(',').filter(p=>['apple','google'].includes(p))
export default function PassButtons({id}){
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  if(!endpoint||!providers.length)return null
  async function save(provider){
    setBusy(true)
    setError('')
    try{
      const url=new URL(endpoint,location.origin)
      if(url.protocol!=='https:'||!(url.origin===location.origin||url.origin===new URL(import.meta.env.VITE_SUPABASE_URL).origin))throw Error()
      const {data:{session}}=await supabase.auth.getSession()
      if(!session)throw Error()
      const result=await fetch(url,{method:'POST',redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({provider,id})})
      if(!result.ok)throw Error()
      if(provider==='google'){
        const {link}=await result.json()
        if(!link.startsWith('https://pay.google.com/gp/v/save/'))throw Error()
        location.assign(link)
      }else{
        if(!result.headers.get('content-type')?.startsWith('application/vnd.apple.pkpass'))throw Error()
        const a=document.createElement('a')
        a.href=URL.createObjectURL(await result.blob())
        a.download='jetuna-demo.pkpass'
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),60000)
      }
    }catch{setError('Не удалось добавить билет. Скачайте PDF.')}
    finally{setBusy(false)}
  }
  return <>{providers.map(p=><button key={p} disabled={busy} className="rounded-xl border py-3" onClick={()=>save(p)}>Добавить в {p==='apple'?'Apple':'Google'} Wallet</button>)}{error&&<p role="alert">{error}</p>}</>
}

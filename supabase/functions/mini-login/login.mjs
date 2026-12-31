const encoder=new TextEncoder()
async function key(bytes){
 return crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
export async function identity(raw,token){
 if(!token||typeof raw!=='string'||raw.length>8192)return null
 const p=new URLSearchParams(raw),hash=p.get('hash')
 if(!/^[a-f0-9]{64}$/.test(hash||'')||new Set(p.keys()).size!==Array.from(p.keys()).length)return null
 const age=Date.now()/1000-Number(p.get('auth_date'))
 if(!Number.isFinite(age)||age < -15||age>120)return null
 p.delete('hash');p.sort()
 const data=Array.from(p,([k,v])=>k+'='+v).join('\n')
 const secret=await crypto.subtle.sign('HMAC',await key(encoder.encode('WebAppData')),encoder.encode(token))
 if(!await crypto.subtle.verify('HMAC',await key(secret),Uint8Array.from(hash.match(/../g),x=>parseInt(x,16)),encoder.encode(data)))return null
 const cid=JSON.parse(p.get('user')||'{}')?.id
 return Number.isSafeInteger(cid)&&cid>0?{cid,signature_hash:hash}:null
}
export async function handle(req,env,send=fetch){
 const headers={'access-control-allow-origin':'https://jetona.ru','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type, apikey, authorization, x-client-info','cache-control':'no-store'}
 const deny=()=>Response.json({ok:false},{headers,status:403})
 if(req.headers.get('origin')!=='https://jetona.ru')return deny()
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>12000)return deny()
 try{
  const {raw,account}=await req.json()
  if(!/^[a-f0-9-]{36}$/.test(account||''))return deny()
  const info=await identity(raw,env('TELEGRAM_BOT_TOKEN'))
  if(!info)return deny()
  const k=env('SUPABASE_SERVICE_ROLE_KEY')
  async function post(path,body){
   const res=await send(env('SUPABASE_URL')+path,{method:'POST',headers:{apikey:k,Authorization:'Bearer '+k,'Content-Type':'application/json'},body:JSON.stringify(body)})
   if(!res.ok)throw Error()
   return res.json()
  }
  const email=await post('/rest/v1/rpc/mini_claim',{...info,account})
  if(!email||typeof email!=='string')return deny()
  const data=await post('/auth/v1/admin/generate_link',{type:'magiclink',email})
  if(data.id!==account||!data.hashed_token)return deny()
  return Response.json({token_hash:data.hashed_token},{headers})
 }catch{return deny()}
}
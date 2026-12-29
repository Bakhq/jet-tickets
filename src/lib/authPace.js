// Local feedback only. Supabase must enforce the authoritative limits.
const pending=new Set()
const history=new Map()
export async function pacedAuth(kind,operation){
 const now=Date.now()
 const recent=(history.get(kind)||[]).filter(ts=>ts>now-60000)
 if(pending.has(kind)||recent.length>=(kind==='login'?6:3)){
   throw Object.assign(new Error('Please wait'),{status:429})
 }
 history.set(kind,[...recent,now])
 pending.add(kind)
 try{
   const result=await operation()
   if(kind==='login'&&!result.error)history.delete(kind)
   return result
 }finally{pending.delete(kind)}
}

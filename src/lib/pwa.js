let deferred=null
let installedThisVisit=false
const displayMode=typeof window!=='undefined'?window.matchMedia('(display-mode: standalone)'):null
const listeners=new Set()
const notify=()=>listeners.forEach(f=>f())
export const installAvailable=()=>Boolean(deferred)&&!appInstalled()
export const appInstalled=()=>Boolean(import.meta.env.VITE_NATIVE==='1'||installedThisVisit||displayMode?.matches||(typeof navigator!=='undefined'&&navigator.standalone===true))
export function subscribeInstall(listener){listeners.add(listener);return()=>listeners.delete(listener)}
export async function requestInstall(){
 if(!installAvailable())return null
 const p=deferred;deferred=null;notify()
 await p.prompt()
 return p.userChoice
}
if(typeof window!=='undefined'){
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferred=event;notify()})
 window.addEventListener('appinstalled',()=>{installedThisVisit=true;deferred=null;notify()})
 if(displayMode?.addEventListener)displayMode.addEventListener('change',notify)
 else displayMode?.addListener?.(notify)
 if(import.meta.env.VITE_NATIVE!=='1'&&import.meta.env.PROD&&'serviceWorker' in navigator){
  const register=()=>navigator.serviceWorker.register('/sw.js').catch(()=>{})
  if(document.readyState==='complete')register()
  else window.addEventListener('load',register,{once:true})
 }
}

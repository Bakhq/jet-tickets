let deferred=null
const listeners=new Set()
const notify=()=>listeners.forEach(f=>f())
export const installAvailable=()=>Boolean(deferred)
export function subscribeInstall(listener){listeners.add(listener);return()=>listeners.delete(listener)}
export async function requestInstall(){if(!deferred)return null;const p=deferred;deferred=null;notify();await p.prompt();return p.userChoice}
if(typeof window!=='undefined'){
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferred=event;notify()})
 window.addEventListener('appinstalled',()=>{deferred=null;notify()})
 if(import.meta.env.PROD&&'serviceWorker' in navigator)window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{})})
}

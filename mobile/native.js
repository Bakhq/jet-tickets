import {App} from '@capacitor/app'
App.addListener('backButton',({canGoBack})=>{
 if(canGoBack)history.back()
 else App.minimizeApp()
})
if(!navigator.onLine&&location.pathname==='/')location.replace('/offline.html')
window.addEventListener('offline',()=>{
 if(document.getElementById('offline-access'))return
 const link=document.createElement('a')
 link.id='offline-access'
 link.href='/offline.html'
 link.textContent='Нет сети · Сохранённая афиша'
 link.style.cssText='position:fixed;top:env(safe-area-inset-top,0px);left:0;right:0;z-index:9999;background:#153e35;color:#fff;text-align:center;padding:12px'
 document.body.append(link)
})
window.addEventListener('online',()=>document.getElementById('offline-access')?.remove())

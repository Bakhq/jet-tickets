// Cache only the fixed offline screen and its brand asset; never cache API responses,
// account data, navigation HTML, payment paths, or any third-party origin.
const CACHE='jetuna-offline-v10-local-only'
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(['/offline.html','/offline.js','/pwa/icon-192.png'].map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('jetuna-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==self.location.origin)return
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.match('/offline.html')));return}
 if(['/pwa/icon-192.png','/offline.js'].includes(u.pathname))event.respondWith(caches.match(u.pathname).then(r=>r||fetch(req)))
})

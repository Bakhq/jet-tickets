import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
for (const name of ['index.html','404.html','offline.html','auth/index.html','auth/reset/index.html']) {
 const html=await readFile('dist/'+name,'utf8')
 const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]||''
 assert.match(policy,/(?:^|; )script-src 'self'(?:;|$)/)
 assert.match(policy,/(?:^|; )object-src 'none'(?:;|$)/)
 assert.match(html,/<meta name="referrer" content="no-referrer"/)
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
   if(/type="application\/ld\+json"/i.test(m[1]))continue
   assert.equal(m[2].trim(),'','No executable inline script in '+name)
   const src=m[1].match(/src="([^"]+)"/)?.[1]
   assert.ok(src?.startsWith('/')&&!src.startsWith('//'),'Local executable script only')
   await access('dist'+src)
 }
}
console.log('PASS document CSP and same-origin executable scripts; server headers separately audited')

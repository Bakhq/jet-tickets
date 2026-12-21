import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const read=path=>readFile(path,'utf8')
const home=await read('dist/index.html')
assert.doesNotMatch(home,/fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com/)
const sitemap=await read('dist/sitemap.xml')
const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])
assert.equal(new Set(urls).size,urls.length,'no duplicate sitemap URLs')
for(const route of ['about','careers','contacts','pricing','refund','terms','privacy']){
 const html=await read('dist/'+route+'/index.html')
 assert.ok(html.includes('href="https://jetona.ru/'+route+'/"'))
 assert.ok(urls.includes('https://jetona.ru/'+route+'/'))
 assert.match(html,/content="index,follow"/)
}
for(const route of ['auth','auth/reset']){
 const html=await read('dist/'+route+'/index.html')
 assert.match(html,/content="noindex,nofollow"/)
 assert.ok(html.includes('href="https://jetona.ru/'+route+'/"'))
 assert.ok(!urls.includes('https://jetona.ru/'+route+'/'))
}
assert.match(await read('dist/404.html'),/content="noindex,follow"/)
assert.match(await read('src/pages/Scan.jsx'),/import jsQR from 'jsqr'/)
assert.match(await read('src/pages/Home.jsx'),/loading="lazy" decoding="async" fetchPriority="low"/)
console.log('PASS static SEO, sitemap, auth noindex, local font and QR, lazy category images')

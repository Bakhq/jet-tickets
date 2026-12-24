// Disposable HTTPS server only. Never change certificate verification or call production APIs.
import assert from 'node:assert/strict'
import {readdir} from 'node:fs/promises'
const site = 'https://localhost:8443'
const request = path => fetch(site + path, {redirect:'manual', signal:AbortSignal.timeout(10000)})
const privatePaths = ['/auth/', '/auth/reset/', '/admin', '/admin/moderation', '/account', '/organizer', '/checkout', '/checkout/confirmation', '/favorites']
function securityHeaders(r) {
  const h=r.headers
  assert.equal(h.get('strict-transport-security'),'max-age=300')
  assert.match(h.get('content-security-policy') || '', /(?:^|;\s*)frame-ancestors 'none'(?:;|$)/)
  assert.match(h.get('content-security-policy') || '', /(?:^|;\s*)script-src 'self'(?:;|$)/)
  assert.match(h.get('content-security-policy') || '', /(?:^|;\s*)object-src 'none'(?:;|$)/)
  assert.equal(h.get('x-frame-options'),'DENY')
  assert.equal(h.get('x-content-type-options'),'nosniff')
  assert.equal(h.get('referrer-policy'),'no-referrer')
  assert.match(h.get('permissions-policy') || '', /payment=\(\)/)
  assert.equal(h.get('cross-origin-opener-policy'),'same-origin-allow-popups')
}
for(const path of ['/', '/catalog/', '/artists/demo-ci', '/events/synthetic-ci', ...privatePaths]){
  const r=await request(path)
  assert.equal(r.status,200,path)
  securityHeaders(r)
  assert.equal(r.headers.get('cache-control'),'no-store',path)
  if(privatePaths.includes(path)) assert.match(r.headers.get('x-robots-tag') || '',/noindex/i,path)
  assert.match(r.headers.get('content-type') || '', /text\/html/,path)
  assert.match(await r.text(),/id="root"/,path)
}
const asset=(await readdir('dist/assets')).find(name=>name.endsWith('.js'))
assert.ok(asset)
const a=await request('/assets/'+asset)
assert.equal(a.status,200)
securityHeaders(a)
assert.equal(a.headers.get('cache-control'),'public, max-age=31536000, immutable')
await a.body?.cancel()
for(const path of ['/qr-payment.jpg','/assets/__missing_header_ci__.js','/.env','/supabase/migrations/hidden.sql','/unmatched-ci-route']){
  const r=await request(path)
  assert.equal(r.status,404,path)
  securityHeaders(r)
  assert.equal(r.headers.get('cache-control'),'no-store')
  await r.body?.cancel()
}
const redirect=await fetch('http://localhost:8080/',{redirect:'manual',signal:AbortSignal.timeout(10000)})
assert.ok([301,308].includes(redirect.status))
assert.equal(new URL(redirect.headers.get('location')).href,site+'/')
await redirect.body?.cancel()
console.log('PASS real TLS, HSTS, CSP, anti-framing, privacy headers, SPA routes, missing files, immutable assets, HTTPS redirect')

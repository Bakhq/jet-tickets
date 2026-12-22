// Read-only public health check. No authentication, mutations, or API calls.
import assert from 'node:assert/strict'
const site='https://jetona.ru'
const get=url=>fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'user-agent':'Jetuna-Public-Health/1.0'}})
const redirect=await get('http://jetona.ru/')
assert.ok([301,308].includes(redirect.status),'HTTP does not redirect to HTTPS')
assert.equal(new URL(redirect.headers.get('location'),'http://jetona.ru/').href,site+'/')
await redirect.body?.cancel()
for(const path of ['/','/auth/','/checkout','/checkout/confirmation']){
  const r=await get(site+path)
  const html=await r.text()
  assert.match(r.headers.get('content-type') || '', /text\/html/,path)
  // GitHub Pages uses a same-origin static SPA redirect for non-prerendered paths.
  if(path.startsWith('/checkout') && r.status===404) {
    assert.match(html,/<script\s+src="\/spa-redirect\.js"/,path)
  } else {
    assert.equal(r.status,200,path)
    assert.match(html,/id="root"/,path)
  }
  assert.match(html,/http-equiv="Content-Security-Policy"/i,path)
  console.log(path+': HTTP '+r.status+'; expected HTML')
}
const retired=await get(site+'/qr-payment.jpg')
assert.equal(retired.status,404,'Retired payment asset must not be publicly served')
await retired.body?.cancel()
console.log('PASS public HTTPS and static release health (not an end-to-end sales test)')

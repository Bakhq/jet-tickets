// Safe, read-only HTTPS header audit. No credentials, no state changes.
const targets=['http://jetona.ru/','https://jetona.ru/','https://jetona.ru/auth/','https://jetona.ru/admin', ...['catalog','community','venues','help','account','checkout'].map(path=>'https://jetona.ru/'+path+'/')]
const names=['strict-transport-security','content-security-policy','content-security-policy-report-only','x-frame-options','x-content-type-options','referrer-policy','permissions-policy','cross-origin-opener-policy']
let httpsSuccess=false
for (const url of targets) {
  try {
    const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'user-agent':'Jetuna-Security-Review/1.0'}})
    const headers=Object.fromEntries(names.map(name=>[name,response.headers.get(name)]))
    const location=response.headers.get('location')
    if (url.startsWith('https:') && url.endsWith('.ru/') && response.ok) httpsSuccess=true
    const hsts=/max-age\s*=\s*[1-9]\d*/i.test(headers['strict-transport-security'] || '')
    const frame=/(?:^|;\s*)frame-ancestors\s+(?:'none'|'self')(?:\s*;|\s*$)/i.test(headers['content-security-policy'] || '') || /^(DENY|SAMEORIGIN)$/i.test(headers['x-frame-options'] || '')
    console.log(JSON.stringify({url,status:response.status,location,headers,hsts,frameProtection:frame}))
    await response.body?.cancel()
  } catch { console.warn(JSON.stringify({url,status:'unavailable'})) }
}
if(!httpsSuccess) console.warn('Production root response was unavailable; live header audit inconclusive.')

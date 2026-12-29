import {resolve4,resolve6,resolveNs,resolveCname} from 'node:dns/promises'
for (const [label,query] of [
  ['NS',resolveNs('jetona.ru')],['A',resolve4('jetona.ru')],['AAAA',resolve6('jetona.ru')],
  ['www CNAME',resolveCname('www.jetona.ru')],['www A',resolve4('www.jetona.ru')]
]) query.then(value=>console.log('DNS',label,value.join(',')),e=>console.log('DNS',label,e.code))
// Safe, read-only HTTPS header audit. No credentials, no state changes.
const targets=['https://www.jetona.ru/','http://jetona.ru/','https://jetona.ru/','https://jetona.ru/auth/','https://jetona.ru/admin', ...['catalog','community','venues','help','account','checkout'].map(path=>'https://jetona.ru/'+path+'/')]
const names=['strict-transport-security','content-security-policy','content-security-policy-report-only','x-frame-options','x-content-type-options','referrer-policy','permissions-policy','cross-origin-opener-policy']
const monitor=process.env.JETUNA_MONITOR==='1'
const gates=new Set(['https://jetona.ru/','https://jetona.ru/auth/','https://jetona.ru/catalog/','https://jetona.ru/account/'])
let httpsSuccess=false
for (const url of targets) {
  try {
    const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'user-agent':'Jetuna-Security-Review/1.0'}})
    const headers=Object.fromEntries(names.map(name=>[name,response.headers.get(name)]))
    const location=response.headers.get('location')
    if (url.startsWith('https:') && url.endsWith('.ru/') && response.ok) httpsSuccess=true
    const hsts=/max-age\s*=\s*[1-9]\d*/i.test(headers['strict-transport-security'] || '')
    const frame=/(?:^|;\s*)frame-ancestors\s+(?:'none'|'self')(?:\s*;|\s*$)/i.test(headers['content-security-policy'] || '') || /^(DENY|SAMEORIGIN)$/i.test(headers['x-frame-options'] || '')
    console.log(JSON.stringify({url,status:response.status,location,server:response.headers.get('server'),github:response.headers.has('x-github-request-id'),headers,hsts,frameProtection:frame}))
    if(monitor && url.startsWith('http:') && location!=='https://jetona.ru/') process.exitCode=1
    if(monitor && gates.has(url)){
      const html=await response.text()
      if(response.status!==200||!html.includes('Content-Security-Policy')||!html.includes("script-src 'self'")||!html.includes('no-referrer')||!html.includes('/assets/')){
        console.error('::error::Unavailable page or missing document controls at '+url)
        process.exitCode=1
      }
      if(!frame||!hsts||headers['x-content-type-options']!=='nosniff'||!headers['permissions-policy']){
        console.warn('::warning::Incomplete edge header policy for '+url)
      }
    }else await response.body?.cancel()
  } catch (e) { if(monitor)process.exitCode=1; console.warn(JSON.stringify({url,status:'unavailable',error:e.name,reason:e.cause?.code||e.code,detail:e.cause?.message?.slice(0,160)})) }
}
if(!httpsSuccess) console.warn('Production root response was unavailable; live header audit inconclusive.')

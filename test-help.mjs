import assert from 'node:assert/strict'
import {lookup,helpTopics,compose,supportEmail} from './src/lib/help.js'
for(const lang of ['ru','tg']){
 const topics=helpTopics(lang)
 assert.equal(new Set(topics.map(x=>x.id)).size,7)
 assert.ok(lookup(topics,'QR-код').some(x=>x.id==='qr'))
 assert.ok(lookup(topics,'платёж').some(x=>x.id==='payment'))
 assert.ok(lookup(topics,'ВОЗВРАТ').some(x=>x.id==='refund'))
 assert.equal(lookup(topics,'zyxqwk').length,0)
 const draft=compose(lang,topics[2],'Вечер & музыка','JET-123','? # &bcc=test@example.invalid')
 const u=new URL(draft.url)
 assert.equal(u.pathname,supportEmail)
 assert.equal(u.searchParams.get('body'),draft.body)
 assert.deepEqual([...u.searchParams.keys()],['subject','body'])
 assert.ok(!compose(lang,topics[1],'','','').body.includes('№'))
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { walletRows } from '../src/lib/ticketWallet.js'

const tickets=[11,2,10,9,7].map((n,i)=>({
  id:n,orderNumber:n,rawStatus:i===3?'pending':'paid',checkedIn:i===1,
  eventId:i===4?'b':'a',eventTitle:'Квартирник',venue:'Москва'
}))
test('search preserves numbering and separates events with identical names',()=>{
  const rows=walletRows(tickets,'№ 11')
  assert.equal(rows.length,1)
  assert.deepEqual(rows[0].group.map(t=>t.id),[2,10,11])
  assert.deepEqual(rows[0].group.filter(t=>!t.checkedIn).map(t=>t.id),[10,11])
  assert.equal(walletRows(tickets,'МОСКВА').length,5)
  assert.equal(walletRows(tickets,'нет').length,0)
})

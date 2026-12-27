import {attendance} from './src/lib/attendance.mjs'
import assert from 'node:assert/strict'
const order={source:'order',quantity:5,state:'paid',entered:'2027-01-01T20:59:59Z'}
const guest={source:'guest',entered:'2027-01-01T21:00:00Z'}
const result=attendance([order,guest,guest,{source:'free'},{source:'guest'},{...order,state:'refund_requested'},{...order,state:'refunded',entered:null}])
assert.equal(result.checked,3)
assert.equal(result.left,1)
assert.equal(result.free,1)
assert.equal(result.refunds,2)
assert.equal(result.refundEntries,1)
assert.deepEqual(result.groups.order,{checked:1,left:0})
assert.deepEqual(result.peak,[Date.parse(guest.entered),2])
assert.equal(result.bins.length,2)
assert.equal(attendance([]).peak[1],0)
console.log('PASS grouped orders, refunds, guests, midnight, peak and empty input')

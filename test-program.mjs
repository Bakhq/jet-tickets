import assert from 'node:assert/strict'
import {daysInMonth,shiftMonth,remaining,byDay} from './src/lib/program.js'
import {matchesDate,localDateOffset} from './src/lib/discovery.js'
assert.equal(shiftMonth('2026-12',1),'2027-01')
assert.equal(shiftMonth('2027-01',-1),'2026-12')
assert.equal(daysInMonth('2024-02').at(-1),'2024-02-29')
assert.equal(daysInMonth('2027-02')[0],'2027-02-01')
const a=localDateOffset(1),b=localDateOffset(2)
assert.ok(matchesDate(a,a))
assert.ok(!matchesDate(b,a))
assert.deepEqual([...byDay([a,a,b].map(rawDate=>({rawDate}))).values()].map(g=>g.length),[2,1])
const e={priceFrom:2000,tiers:[{capacity:40,sold:38},{capacity:3,sold:1},{capacity:20,sold:0,archived:true}]}
assert.equal(remaining(e),4)
assert.equal(remaining({...e,freeRegistrationEnabled:true}),null)
assert.equal(remaining({...e,tiers:[{capacity:1,sold:1}]}),0)
for(const tiers of [[],[{capacity:1,sold:null}],[{capacity:2,sold:3}]])assert.equal(remaining({...e,tiers}),null)

import {dateFilter} from './src/lib/discovery.js'
const cases=[
 ['2026-12-31','weekend',['2027-01-02','2027-01-03']],
 ['2027-01-02','weekend',['2027-01-02','2027-01-03']],
 ['2027-01-03','weekend',['2027-01-03']],
 ['2026-12-31','month',['2026-12-31']],
 ['2027-01-02','today',['2027-01-02']],
 ['2027-01-02','2027-01-01',[]]
]
for(const [today,mode,expected] of cases){
 assert.deepEqual(['2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03','2027-01-04'].filter(dateFilter(mode,today)),expected)
}

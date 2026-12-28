import {progress,preview} from './src/lib/bonus.js'
import assert from 'node:assert/strict'
const rules={silver:200,gold:500,silver_pct:5,gold_pct:10}
for(const [points,level,next,missing] of [[0,'start','silver',200],[150,'start','silver',50],[200,'silver','gold',300],[499,'silver','gold',1],[500,'gold',null,0],[650,'gold',null,0]]){
 const p=progress({...rules,points})
 assert.deepEqual([p.level,p.next,p.missing],[level,next,missing])
 assert.ok(p.percent<=100&&p.percent>=0)
}
assert.deepEqual(preview(rules,2000),[100,200])
assert.deepEqual(preview(rules,1999),[99,199])
for(const props of [{silver:500},{silver:0},{gold_pct:5},{gold_pct:51},{silver_pct:1.5}])assert.equal(preview({...rules,...props},2000),null)
assert.equal(preview(rules,0),null)

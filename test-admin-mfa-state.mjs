import assert from 'node:assert/strict'
import {classifyAdminMfa, inspectAdminMfa} from './src/lib/adminMfa.js'
const totp={id:'synthetic-factor',factor_type:'totp',status:'verified'}
const unfinished={id:'unfinished',factor_type:'totp',status:'unverified'}
const phone={id:'phone-factor',factor_type:'phone',status:'verified'}
for(const [current,next,factors,mode] of [
 ['aal1','aal1',[],'enroll'],['aal1','aal2',[totp],'challenge'],['aal2','aal2',[totp],'ready'],
 ['aal2','aal1',[totp],'challenge'],['aal1','aal1',[unfinished],'enroll'],['aal2','aal2',[phone],'enroll'],
 [null,null,[],'error']
]) assert.equal(classifyAdminMfa({currentLevel:current,nextLevel:next},{all:factors}).mode,mode)
assert.equal(classifyAdminMfa({currentLevel:'aal1',nextLevel:'aal1'},{all:[unfinished]}).unfinished.length,1)
const mocked={mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal2',nextLevel:'aal2'}}),listFactors:async()=>({data:{all:[totp]}})}}
assert.equal((await inspectAdminMfa(mocked,'synthetic')).mode,'ready')
await assert.rejects(inspectAdminMfa(mocked,''));await assert.rejects(inspectAdminMfa({mfa:{getAuthenticatorAssuranceLevel:async()=>({error:'mock'})}},'synthetic'))
console.log('PASS admin MFA state, verified factors, fail-closed error handling')

import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {pacedAuth} from '../src/lib/authPace.js'
const ok=async()=>({error:null})
const failed=async()=>({error:true})
const one=pacedAuth('login',ok)
await assert.rejects(pacedAuth('login',ok),{status:429})
await one
for(let i=0;i<6;i++)await pacedAuth('login',failed)
await assert.rejects(pacedAuth('login',ok),{status:429})
for(let i=0;i<3;i++)await pacedAuth('email',ok)
await assert.rejects(pacedAuth('email',ok),{status:429})
const read=path=>readFile(path,'utf8')
const app=await read('src/App.jsx')
for(const route of ['/checkout','/checkout/confirmation']){
 assert.ok(app.includes('path="'+route+'" element={<CheckoutMaintenance />}'), 'Real checkout requires separate approval and payment tests')
}
const html=await read('dist/index.html')
assert.ok(html.includes("base-uri 'none'"))
assert.ok(!html.includes('*.supabase.co'))
const origin=new URL(process.env.VITE_SUPABASE_URL).origin
assert.ok(html.includes(origin+' ')||html.includes(origin+';'))
console.log('PASS local request pacing, restricted connections and maintenance checkout')

import assert from 'node:assert/strict'
import {assertPublicEnv} from './scripts/validate-public-env.mjs'
const url='https://demo-example.supabase.co'
const jwt=role=>['e30',Buffer.from(JSON.stringify({role})).toString('base64url'),'test'].join('.')
const env=(key,u=url)=>({VITE_SUPABASE_URL:u,VITE_SUPABASE_ANON_KEY:key})
for (const key of ['sb_publishable_synthetic_example',jwt('anon')]) assert.doesNotThrow(()=>assertPublicEnv(env(key)))
for (const key of ['sb_secret_synthetic_example',jwt('service_role'),jwt('authenticated'),'test',null,'']) assert.throws(()=>assertPublicEnv(env(key)))
for (const u of ['http://demo-example.supabase.co','https://demo-example.supabase.co.evil.invalid','https://user:pass@demo-example.supabase.co','https://demo-example.supabase.co/private','https://demo-example.supabase.co/?x=y']) assert.throws(()=>assertPublicEnv(env(jwt('anon'),u)))
console.log('PASS public deployment configuration validation')

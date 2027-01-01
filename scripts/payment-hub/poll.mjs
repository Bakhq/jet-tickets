import {setTimeout as delay} from 'node:timers/promises'
import {sweep} from './sync.mjs'

// Single process per organizer, scheduled pull. Do not retry expired credentials in a loop.
export async function poll(env,run=sweep,sleep=delay){
 if(env.HUB_SYNC_ENABLED!=='true')throw Error('Sync disabled')
 let failures=0
 for(;;){
  try{
   const count=await run(env)
   console.log(new Date().toISOString(),'orders processed',count)
   failures=0
  }catch(e){
   if(/HTTP (401|403)/.test(e.message)||++failures>=3)throw Error('Check credentials, binding and provider schema')
   console.warn('Sweep failed. No payment confirmation inferred.')
  }
  await sleep(120000*2**failures)
 }
}
if(import.meta.main)poll(process.env).catch(e=>{console.error(e.message);process.exitCode=1})

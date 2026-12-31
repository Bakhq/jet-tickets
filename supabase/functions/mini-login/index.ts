import {handle} from './login.mjs'
Deno.serve(req=>handle(req,(name:string)=>Deno.env.get(name)))
import {useEffect,useState} from 'react'
import {supabase} from './supabaseClient.js'

export function useConcertSale(slug){
 const [open,setOpen]=useState(false)
 useEffect(()=>{
   if(slug!=='bakhrom-kodir-kvartirnik-2027'){setOpen(false);return}
   let live=true, seq=0
   async function refresh(){
     const call=++seq
     try{
       const {data,error}=await supabase.rpc('concert_sales_open')
       if(live&&call===seq)setOpen(!error&&data===true)
     }catch{if(live&&call===seq)setOpen(false)}
   }
   refresh()
   const timer=setInterval(()=>{if(!document.hidden)refresh()},30000)
   window.addEventListener('focus',refresh)
   return ()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[slug])
 return slug==='bakhrom-kodir-kvartirnik-2027'&&open
}

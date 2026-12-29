import {useEffect,useState} from 'react'
import './Stage.css'

const modes=['auto','dark','light']
function preference(){
  try{return modes.find(m=>m===localStorage.getItem('jetuna:theme'))||'auto'}
  catch{return 'auto'}
}
const system=window.matchMedia('(prefers-color-scheme: dark)')
function apply(mode){
  document.documentElement.dataset.jtheme=mode==='auto'?(system.matches?'dark':'light'):mode
}
apply(preference())

export default function Appearance({lang}){
  const [mode,set]=useState(preference)
  useEffect(()=>{
    const update=()=>apply(mode)
    update()
    system.addEventListener('change',update)
    return ()=>system.removeEventListener('change',update)
  },[mode])
  const index=modes.indexOf(mode),next=(index+1)%3
  const labels=lang==='tg'?['аз рӯи система','торик','равшан']:['системная','тёмная','светлая']
  const label=(lang==='tg'?'Мавзӯъ — ':'Тема — ')+labels[index]+' → '+labels[next]
  return <button type="button" className="j-theme" aria-label={label} title={label} onClick={()=>{
    try{localStorage.setItem('jetuna:theme',modes[next])}catch{/* session only */}
    set(modes[next])
  }}>
    <svg key={mode} width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      {index===0?<><circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18Z"/></>:index===1?<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></>}
    </svg>
  </button>
}

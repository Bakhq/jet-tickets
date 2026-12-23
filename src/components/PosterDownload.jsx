import {useEffect,useRef,useState} from 'react'
import {dateKey} from '../lib/discovery.js'

export default function PosterDownload({event}){
  const [status,setStatus]=useState('')
  const mounted=useRef(false)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  if(event.status!=='active'||event.rawDate<dateKey())return null
  async function save(story){
    setStatus('busy')
    try{
      const {renderPoster}=await import('../lib/socialPoster.js')
      const blob=await renderPoster(event,story)
      if(!mounted.current)return
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download='jetuna-'+event.id+(story?'-story':'-post')+'.png'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(link.href),60000)
      setStatus('')
    }catch{if(mounted.current)setStatus('error')}
  }
  return <section className="mt-2">
    <h3 className="text-sm font-semibold mb-2">Скачать афишу в PNG</h3>
    <div className="grid grid-cols-2 gap-2">
      {['Пост 4:5','Сторис 9:16'].map((label,i)=><button type="button" className="bg-ink text-white rounded-xl py-3 text-sm font-medium disabled:opacity-60" key={label} disabled={status==='busy'} onClick={()=>save(i===1)}>{label}</button>)}
    </div>
    {status&&<p role="status" className="text-sm mt-2">{status==='busy'?'Готовим афишу…':'Не удалось сохранить афишу. Попробуйте ещё раз.'}</p>}
  </section>
}

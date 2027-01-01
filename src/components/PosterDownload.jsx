import {useLanguage} from '../lib/language.js'
import {useEffect,useRef,useState} from 'react'
import {dateKey} from '../lib/discovery.js'

export default function PosterDownload({event,promotionLink}){
 const {t}=useLanguage()

  const [status,setStatus]=useState('')
  const [preview,setPreview]=useState(false)
  const [file,setFile]=useState(null)
  const panel=useRef(null)
  useEffect(()=>{
    if(!file)return
    panel.current?.scrollIntoView({block:'nearest'})
    return ()=>URL.revokeObjectURL(file.url)
  },[file])
  const mounted=useRef(false)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  if(event.status!=='active'||event.rawDate<dateKey())return null
  async function save(story){
    const wide=story==="banner"
    setFile(null)
    setStatus('busy')
    try{
      const {renderPoster}=await import('../lib/socialPoster.js')
      const blob=await renderPoster(event,story,promotionLink)
      if(!mounted.current)return
      const filename='jetuna-'+event.id+(wide?'-telegram':story?'-story':'-post')+'.png'
      if(preview){
        const attachment=typeof File==='function'?new File([blob],filename,{type:'image/png'}):null
        setFile({attachment,url:URL.createObjectURL(blob),filename,height:wide?608:story?1920:1350})
        setStatus('')
        return
      }
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download=filename
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(link.href),60000)
      setStatus('')
    }catch{if(mounted.current)setStatus('error')}
  }
  return <section className="mt-2">
    <h3 className="text-sm font-semibold mb-2">{t("Скачать афишу в PNG")}</h3>
    <label className="flex items-center gap-2 text-sm mb-3 cursor-pointer">
      <input type="checkbox" checked={preview} disabled={status==='busy'} onChange={e=>{setPreview(e.target.checked);setFile(null)}} className="w-4 h-4 accent-teal-deep"/>
      {t("Сначала показать афишу")}
    </label>
    <div className="grid grid-cols-2 gap-2">
      {['Пост 4:5','Сторис 9:16','Telegram 16:9'].map((label,i)=><button type="button" className="bg-ink text-white rounded-xl py-3 text-sm font-medium disabled:opacity-60" key={label} disabled={status==='busy'} onClick={()=>save(i===2?'banner':i===1)}>{t(label)}</button>)}
    </div>
    {file&&<div ref={panel} className="mt-3">
      <img className="mx-auto max-h-[42dvh] max-w-full rounded-xl" src={file.url} alt={'Предпросмотр афиши «'+event.title+'»'} />
      {file.attachment&&navigator.share&&navigator.canShare?.({files:[file.attachment]})&&<button type="button" className="secondary-action mt-3 w-full" onClick={async()=>{try{await navigator.share({files:[file.attachment],title:event.title})}catch(e){if(e.name!=='AbortError')setStatus('error')}}}>{t("Поделиться изображением")}</button>}
      <a className="mt-3 flex justify-center rounded-xl bg-teal text-ink py-3 text-sm font-semibold" href={file.url} download={file.filename}>{t("Скачать PNG · 1080 ×")} {file.height}</a>
    </div>}
    {status&&<p role="status" className="text-sm mt-2">{status==='busy'?t('Готовим афишу…'):t('Не удалось сохранить афишу. Попробуйте ещё раз.')}</p>}
  </section>
}

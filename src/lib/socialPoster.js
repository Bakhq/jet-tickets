import qrcode from '../vendor/qrcode.mjs'
import {dateKey} from './discovery.js'

export function posterPrice(event) {
  if(event.freeRegistrationEnabled)return 'Бесплатная регистрация'
  if(!(event.priceFrom>0))return 'Подробности на сайте'
  return (event.tiers?.length>1?'от ':'')+event.priceFrom.toLocaleString('ru-RU')+' ₽'
}

function image(src){
  return new Promise(resolve=>{
    if(!src)return resolve(null)
    const img=new Image()
    const timer=setTimeout(()=>resolve(null),5000)
    img.crossOrigin='anonymous'
    img.referrerPolicy='no-referrer'
    img.onload=()=>{clearTimeout(timer);resolve(img)}
    img.onerror=()=>{clearTimeout(timer);resolve(null)}
    img.src=src
  })
}

function drawLink(ctx,url,x,y,size=240){
  const qr=qrcode(0,'M')
  qr.addData(url,'Byte')
  qr.make()
  const n=qr.getModuleCount(),scale=Math.floor(size/(n+8)),margin=Math.floor((size-n*scale)/2)
  ctx.fillStyle='#fff'
  ctx.fillRect(x,y,size,size)
  ctx.fillStyle='#0b0a0d'
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    if(qr.isDark(i,j))ctx.fillRect(x+margin+j*scale,y+margin+i*scale,scale,scale)
  }
}

function wordmark(ctx,x,y,scale){
  // Use the same fixed outlines as the header so the macron stays over u.
  const svg=document.querySelector('header .jet-wordmark')
  if(!svg)return
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(scale,scale)
  ctx.translate(-svg.viewBox.baseVal.x,-svg.viewBox.baseVal.y)
  ctx.fillStyle='#f5f3ef'
  for(const path of svg.querySelectorAll('path'))ctx.fill(new Path2D(path.getAttribute('d')))
  ctx.restore()
}

export async function renderPoster(event,story,promotionLink){
  if(event.status!=='active'||event.rawDate<dateKey())throw Error('Unavailable')
  const [cover,mark]=await Promise.all([image(event.coverImageUrl),image('/favicon.svg'),document.fonts.ready])
  const canvas=document.createElement('canvas')
  canvas.width=1080
  const height=canvas.height=story==='banner'?608:story?1920:1350
  const ctx=canvas.getContext('2d')
  const ink='#0b0a0d',teal='#14cfbe',cream='#f5f3ef'
  const top=story?180:50, photo=top+100, bottom=height-(story?230:60)
  const font=(size,weight)=>{ctx.font=weight+' '+size+'px "Jost Variable",sans-serif'}
  function line(text,x,y,size,width,color=cream,weight=500){
    font(size,weight)
    const chars=Array.from(text).slice(0,100)
    while(chars.length&&ctx.measureText(chars.join('')+'…').width>width)chars.pop()
    ctx.fillStyle=color
    ctx.fillText(ctx.measureText(text).width>width?chars.join('')+'…':text,x,y)
  }
  ctx.fillStyle=ink
  ctx.fillRect(0,0,1080,height)
  if(story==='banner'){
    if(cover){
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(24,24,420,560,26)
      ctx.clip()
      const scale=Math.max(420/cover.width,560/cover.height)
      ctx.drawImage(cover,234-cover.width*scale/2,304-cover.height*scale/2,cover.width*scale,cover.height*scale)
      ctx.restore()
    }else{
      ctx.fillStyle='#103f39'
      ctx.fillRect(24,24,420,560)
      if(mark)ctx.drawImage(mark,114,184,240,240)
    }
    wordmark(ctx,480,42,0.75)
    line([event.date,event.time].filter(Boolean).join(' · '),480,170,34,560,teal)
    twoLines(event.title,247,48,32,560,cream,650)
    line(event.city||'',480,410,36,350)
    line(posterPrice(event),480,470,30,350,teal)
    line('jetona.ru',480,548,30,350)
    drawLink(ctx,promotionLink||'https://jetona.ru/events/'+encodeURIComponent(event.id)+'/',850,374,198)
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG')),'image/png'))
  }
  if(mark)ctx.drawImage(mark,56,top-5,80,80)
  wordmark(ctx,mark?150:60,top+5,0.82)
  line('jetona.ru',815,top+49,44,220,teal)
  const photoHeight=story?600:520
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(48,photo,984,photoHeight,32)
  ctx.clip()
  if(cover){
    const scale=Math.max(984/cover.width,photoHeight/cover.height)
    ctx.drawImage(cover,540-cover.width*scale/2,photo+(photoHeight-cover.height*scale)/2,cover.width*scale,cover.height*scale)
  }else{
    ctx.fillStyle='#103934'
    ctx.fillRect(48,photo,984,photoHeight)
    if(story==='banner'){
    if(cover){
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(24,24,420,560,26)
      ctx.clip()
      const scale=Math.max(420/cover.width,560/cover.height)
      ctx.drawImage(cover,234-cover.width*scale/2,304-cover.height*scale/2,cover.width*scale,cover.height*scale)
      ctx.restore()
    }else{
      ctx.fillStyle='#103f39'
      ctx.fillRect(24,24,420,560)
      if(mark)ctx.drawImage(mark,114,184,240,240)
    }
    wordmark(ctx,480,42,0.75)
    line([event.date,event.time].filter(Boolean).join(' · '),480,170,34,560,teal)
    twoLines(event.title,247,48,32,560,cream,650)
    line(event.city||'',480,410,36,350)
    line(posterPrice(event),480,470,30,350,teal)
    line('jetona.ru',480,548,30,350)
    drawLink(ctx,promotionLink||'https://jetona.ru/events/'+encodeURIComponent(event.id)+'/',850,374,198)
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG')),'image/png'))
  }
  if(mark)ctx.drawImage(mark,320,photo+(photoHeight-440)/2,440,440)
    else wordmark(ctx,315,photo+photoHeight/2-76,2)
  }
  ctx.restore()
  const when=photo+photoHeight+(story?100:75)
  line([event.date,event.time,event.ageRating].filter(Boolean).join('   ·   '),60,when,47,960,teal,600)
  function twoLines(value,y,maxSize,minSize,width,color,weight){
    for(let size=maxSize;size>=minSize;size-=2){
      font(size,weight)
      const words=value.trim().split(/\s+/)
      let first=words.shift()
      while(words.length&&ctx.measureText(first+' '+words[0]).width<=width)first+=' '+words.shift()
      const rest=words.join(' ')
      if(size>minSize&&[first,rest].some(t=>ctx.measureText(t).width>width))continue
      line(first,60,y,size,width,color,weight)
      if(rest)line(rest,60,y+size+6,size,width,color,weight)
      break
    }
  }
  twoLines(event.title,when+100,76,44,960,cream,650)
  ctx.fillStyle='#34423f'
  ctx.fillRect(60,bottom-270,960,2)
  line(event.city||'',60,bottom-185,48,680,cream,600)
  twoLines(event.address||event.venue||'',bottom-135,34,26,680,'#d0d5d4',500)
  line(posterPrice(event),60,bottom-30,47,680,teal,600)
  drawLink(ctx,promotionLink||'https://jetona.ru/events/'+encodeURIComponent(event.id)+'/',780,bottom-245)
  line('Об афише',828,bottom+30,30,190)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG')),'image/png'))
}

export function promotionQr(link){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1200
 drawLink(canvas.getContext('2d'),link,0,0,1200)
 return canvas.toDataURL('image/png')
}

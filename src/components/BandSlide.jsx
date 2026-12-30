import {useEffect,useState} from 'react'
import './BandSlide.css'

const photo = '/images/kvartirnik-band.webp'

export default function BandSlide({slug}) {
  const [ready,setReady] = useState(false)
  const enabled = slug === 'bakhrom-kodir-kvartirnik-2027'
  useEffect(()=>{
    if (!enabled) return
    const image = new Image()
    image.onload = () => setReady(true)
    image.src = photo
    return () => { image.onload = null }
  },[enabled])
  if (!enabled || !ready) return null
  return <span aria-hidden="true" className="band-slide" style={{'--band-photo':'url('+photo+')'}}/>
}

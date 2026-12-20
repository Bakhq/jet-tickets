// A ticket silhouette with an original stepped rhombus inspired by Pamiri
// textile ornament. The monochrome silhouette stays legible at small sizes.
import mark from '../assets/brand/jetuna-mark.svg'
export default function JetMark({ size = 24, className = '' }) {
  return <img src={mark} alt="" aria-hidden="true" width={size} height={Math.round(size * .75)} className={`jet-mark shrink-0 object-contain ${className}`}/>
}

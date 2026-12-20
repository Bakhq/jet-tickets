import { Link } from 'react-router-dom'
import { CATEGORY_LABELS } from '../lib/discovery.js'
import { categoryImage } from '../lib/editorial.js'
export default function EventCard({event}) {
  const cover = event.coverImageUrl || categoryImage(event.category)
  const isFree = event.priceFrom === 0
  return <Link to={`/events/${event.id}`} className="editorial-event">
    <div className="event-cover"><img src={cover} loading="lazy" alt=""/>
      {!event.coverImageUrl && <span className="event-label illustration">Иллюстрация</span>}
      {event.lowStock && <span className="event-label stock" style={{left:'auto',right:13}}>Мало билетов</span>}
      <span className="event-type">{CATEGORY_LABELS[event.category]||event.category}</span>
    </div>
    <div className="editorial-event-info">
      <p className="event-meta">{event.date}{event.time ? ' · '+event.time : ''}</p>
      <h3>{event.title}</h3>
      <p className="event-location">{event.city}{event.venue?' · '+event.venue:''}</p>
      <div className="event-bottom"><span>{!event.tiers?.length ? 'Билеты уточняются' : isFree ? 'Бесплатно' : `от ${event.priceFrom.toLocaleString('ru-RU')} ₽`}</span><span className="event-arrow" aria-hidden="true">↗</span></div>
    </div>
  </Link>
}

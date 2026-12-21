import { Link } from 'react-router-dom'
import { CATEGORY_LABELS } from '../lib/discovery.js'
import { categoryImage } from '../lib/editorial.js'
export default function EventCard({event}) {
  const cover = event.coverImageUrl || categoryImage(event.category)
  return <Link to={`/events/${event.id}`} className="editorial-event">
    <div className="event-cover"><img src={cover} loading="lazy" alt=""/>
      {!event.coverImageUrl && <span className="event-label illustration">Иллюстрация</span>}
      <span className="event-type">{CATEGORY_LABELS[event.category]||event.category}</span>
    </div>
    <div className="editorial-event-info">
      <p className="event-meta">{event.date}{event.time ? ' · '+event.time : ''}</p>
      <h3>{event.title}</h3>
      <p className="event-location">{event.city}{event.venue?' · '+event.venue:''}</p>
      <div className="event-bottom"><span>{event.freeRegistrationEnabled ? 'Бесплатная регистрация' : event.priceFrom > 0 ? `${event.tiers?.length > 1 ? 'от ' : ''}${event.priceFrom.toLocaleString('ru-RU')} ₽` : 'Подробнее о событии'}</span><span className="event-arrow" aria-hidden="true">↗</span></div>
    </div>
  </Link>
}

import {useConcertSale} from '../lib/useConcertSale.js'
import BandSlide from '../components/BandSlide.jsx'
import {Stock} from './Program.jsx'
import {remaining} from '../lib/program.js'
import {useLanguage,eventDate} from '../lib/language.js'
import {recoverCover} from './BackupSchedule.jsx'
import { Link } from 'react-router-dom'
import { CATEGORY_LABELS } from '../lib/discovery.js'
import { categoryImage } from '../lib/editorial.js'
export default function EventCard({event, featured = false}) {
  const {t,lang}=useLanguage()
  const salesOpen=useConcertSale(event?.id)
  const cover = event.coverImageUrl || categoryImage(event.category)
  return <Link to={`/events/${event.id}`} className={`editorial-event${featured ? " premium-featured-event" : ""}${event.coverImageUrl ? " event-has-poster" : ""}`}>
    <div className="event-cover"><img src={cover} onError={e=>recoverCover(e,event.id)} loading={featured ? "eager" : "lazy"} decoding="async" alt=""/><BandSlide slug={event.id}/>
      {!event.coverImageUrl && <span className="event-label illustration">{t('Иллюстрация')}</span>}
      <span className="event-type">{t(CATEGORY_LABELS[event.category]||event.category)}</span>
    </div>
    <div className="editorial-event-info">
      {featured && <p className="premium-event-category">{t(CATEGORY_LABELS[event.category]||event.category)}</p>}
      <p className="event-meta">{eventDate(event,lang)}{event.time ? ' · '+event.time : ''}</p>
      <h3>{t(event.title)}</h3>
      <p className="event-location">{event.city}{event.venue?' · '+event.venue:''}</p>
       <Stock event={event} lang={lang} paused={!salesOpen&&event.id==="bakhrom-kodir-kvartirnik-2027"}/>
       {remaining(event)!==0 && !event.freeRegistrationEnabled && event.priceFrom>0 && <p className="mt-2 text-sm font-medium">{salesOpen&&event.priceFrom===2000?(lang==='tg'?'Харидани чипта':'Купить билет'):(lang==='tg'?'Фурӯш муваққатан баста аст':'Продажи временно закрыты')}</p>}
      <div className="event-bottom"><span>{event.freeRegistrationEnabled ? t('Бесплатная регистрация') : event.priceFrom > 0 ? `${event.tiers?.length > 1 ? t('от ') : ''}${event.priceFrom.toLocaleString('ru-RU')} ₽` : t('Подробнее о событии')}</span><span className="premium-event-link">{featured && <span className="premium-event-link-label">{t('Подробнее')}</span>}<span className="event-arrow" aria-hidden="true">↗</span></span></div>
    </div>
  </Link>
}

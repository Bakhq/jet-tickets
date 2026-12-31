import SaleAlerts from './SaleAlerts.jsx'
import { useLanguage } from '../lib/language.js'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getFreeRegistration, registerFreeEvent, cancelFreeRegistration, countEventRegistrations } from '../lib/api.js'
import { dateKey } from '../lib/discovery.js'

export default function FreeRegistration({ event, paused=false }) {
  const {t,lang} = useLanguage()
  const { user, loading } = useAuth()
  const location = useLocation()
  const uid = user?.is_anonymous ? null : user?.id
  const isOwner = uid && uid === event.organizerId
  const past = event.rawDate < dateKey()
  const paid = !event.freeRegistrationEnabled && event.priceFrom > 0
  const open = event.status === 'active' && event.freeRegistrationEnabled && event.rawDate >= dateKey()
  const [registered, setRegistered] = useState(null)
  const [count, setCount] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const inFlight = useRef(false)
  useEffect(() => {
    let active = true
    setRegistered(null)
    setError('')
    if (uid) {
      getFreeRegistration(event.dbId, uid).then(value => {
        if (active) setRegistered(value)
      }).catch(() => { if (active) setError('Не удалось проверить регистрацию. Попробуйте ещё раз.') })
      if (isOwner) countEventRegistrations(event.dbId).then(n => { if (active) setCount(n) }).catch(() => {})
    }
    return () => { active = false }
  }, [event.dbId, uid, retry, isOwner])

  async function change() {
    if (!uid || registered === null || inFlight.current || (!registered && !open)) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      if (registered) await cancelFreeRegistration(event.dbId, uid)
      else await registerFreeEvent(event.dbId)
      // Re-read the authoritative state, including duplicate/cancel races.
      setRegistered(await getFreeRegistration(event.dbId, uid))
      if (isOwner) setCount(await countEventRegistrations(event.dbId))
    } catch {
      setError('Не удалось изменить регистрацию. Обновите её статус и повторите попытку.')
    } finally { setBusy(false); inFlight.current = false }
  }

  return <section id="event-access" tabIndex={-1} className="rsvp-panel lg:sticky lg:top-6" aria-labelledby="registration-heading">
    <p className="rsvp-kicker">{open ? t('БЕСПЛАТНОЕ УЧАСТИЕ') : t('АФИША JETŪNA')}</p>
    <h2 id="registration-heading">{registered ? t('Вы зарегистрированы') : open ? t('Присоединяйтесь') : past ? t('Событие завершилось') : paid ? t('Билеты') : t('Регистрация закрыта')}</h2>
    {(registered || open || (!paid && !past)) && <p>{registered ? t('Ваша запись сохранена в личном кабинете. Вы можете отменить её в любое время.') : open ? t('Отметьте своё участие в событии. Никаких платежей или комиссий.') : t('Бесплатная регистрация сейчас недоступна.')}</p>}
    {loading || (uid && registered === null && !error) ? <p role="status">{t('Проверяем регистрацию…')}</p>
      : registered ? <button className="rsvp-secondary" disabled={busy || !!error} onClick={change}>{busy ? t('Сохраняем…') : t('Отменить регистрацию')}</button>
      : open && !uid ? <Link className="rsvp-action" to="/auth" state={{from: location}}>{t('Войти и зарегистрироваться')}</Link>
      : open && <button className="rsvp-action" disabled={busy || registered === null || !!error} onClick={change}>{busy ? t('Сохраняем…') : t('Зарегистрироваться бесплатно')}</button>}
    {error && <div role="alert" className="rsvp-error">{t(error)}<button className="rsvp-secondary" onClick={()=>setRetry(n=>n+1)}>{t('Проверить статус')}</button></div>}
    {registered && <Link className="rsvp-account" to="/account?section=registrations">{t('Мои регистрации ↗')}</Link>}
    {isOwner && <div className="rsvp-owner"><p>{t('Записалось:')} {count ?? '—'}</p><Link to={`/organizer/events/${event.dbId}/edit`}>{t('Настройки события ↗')}</Link></div>}
    {(open || registered) && <small>{t('Регистрация не является билетом и не гарантирует место. Условия посещения уточняйте у организатора.')}</small>}
    {paused&&<p className="font-bold">{lang==='tg'?'Фурӯш муваққатан баста аст':'Продажи временно закрыты'}</p>}
    {!open && event.priceFrom > 0 && <div className="rsvp-owner"><p>{t('Стоимость билета:')} <strong>{event.tiers?.length > 1 ? t('от ') : ''}{event.priceFrom.toLocaleString('ru-RU')} ₽</strong></p></div>}
    {!event.freeRegistrationEnabled&&event.tiers?.length>1&&<ul className="my-3">{event.tiers.map(t=><li className="flex justify-between gap-3 py-2" key={t.id}><span className="min-w-0 break-words">{t.name}</span><strong className="whitespace-nowrap">{t.price.toLocaleString('ru-RU')} ₽</strong></li>)}</ul>}
    {paid && !past && !isOwner && !loading && event.status==='active' ? <SaleAlerts event={event} uid={uid}/> :
    !paused&&<small>{t('Продажа билетов временно недоступна.')}</small>}
  </section>
}


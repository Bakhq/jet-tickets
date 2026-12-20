import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import SimpleHeader from '../components/SimpleHeader.jsx'
import { MinimalFooter } from '../components/Footer.jsx'
import JetMark from '../components/JetMark.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { SERVICE_FEE_RATE, createOrder, getEvent } from '../lib/api.js'

function StepIndicator() {
  return (
    <div className="pt-6 sm:pt-8 flex items-center justify-center gap-3 sm:gap-4">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 sm:w-[26px] sm:h-[26px] rounded-full bg-teal text-ink text-xs sm:text-[13px] font-bold flex items-center justify-center">
          ✓
        </div>
        <span className="text-xs sm:text-sm font-semibold text-muted hidden sm:inline">Билеты</span>
      </div>
      <div className="w-7 sm:w-12 h-px bg-border-2" />
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 sm:w-[26px] sm:h-[26px] rounded-full bg-ink text-cream text-xs sm:text-[13px] font-bold flex items-center justify-center">
          2
        </div>
        <span className="text-xs sm:text-sm font-semibold text-ink-2">Данные и оплата</span>
      </div>
      <div className="w-7 sm:w-12 h-px bg-border-2" />
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 sm:w-[26px] sm:h-[26px] rounded-full bg-border-2 text-muted text-xs sm:text-[13px] font-bold flex items-center justify-center">
          3
        </div>
        <span className="text-xs sm:text-sm font-semibold text-muted hidden sm:inline">Готово</span>
      </div>
    </div>
  )
}

export default function Checkout() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const { user, profile, loading: authLoading } = useAuth()

  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const submissionLock = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const eventId = state?.eventId
  const selections = state?.selections

  // No valid cart in nav state (e.g. someone lands here directly) — there's
  // nothing to check out, so send them back to pick tickets first.
  useEffect(() => {
    if (!eventId || !Array.isArray(selections) || !selections.length) {
      navigate('/catalog', { replace: true })
      return
    }
    let active = true
    getEvent(eventId)
      .then((ev) => {
        if (!active) return
        if (!ev) {
          navigate('/catalog', { replace: true })
          return
        }
        setEvent(ev)
      })
      .catch(() => active && setLoadError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [eventId, selections, navigate, attempt])

  if (loading || !event) {
    return (
      <div className="min-h-screen flex flex-col">
        <SimpleHeader note="Безопасное оформление заказа" action={{ label: '✕ Отмена', to: '/' }} />
        <div className="flex-1 flex flex-col gap-4 items-center justify-center px-6 text-sm text-muted text-center" role="status">
          {loadError ? <><p>Не удалось загрузить мероприятие. Заказ не оформлен.</p>
            <button type="button" className="rounded-lg border border-border px-4 py-2" onClick={() => { setLoadError(false); setLoading(true); setAttempt(n => n + 1) }}>Повторить попытку</button>
            <Link to="/catalog" className="font-semibold text-teal-deep">Вернуться в афишу</Link></> : 'Загрузка…'}
        </div>
        <MinimalFooter />
      </div>
    )
  }

  const cartValid = event.status === 'active' && selections.length > 0 && new Set(selections.map(s => s.tierId)).size === selections.length && selections.every(s => {
    const tier = event.tiers.find(t => t.id === s.tierId)
    return tier && Number.isInteger(s.qty) && s.qty > 0 && s.qty <= tier.capacity - tier.sold && Number(s.price) === Number(tier.price)
  })
  const subtotal = selections.reduce((sum, s) => sum + s.price * s.qty, 0)
  const fee = Math.round(subtotal * SERVICE_FEE_RATE)
  const total = subtotal + fee

  const handlePay = async (e) => {
    e.preventDefault()
    if (submissionLock.current || authLoading || !user) return
    if (!cartValid) { setError('Билеты или цены изменились. Выберите билеты заново.'); return }
    setError('')
    const form = new FormData(e.target)
    const firstName = form.get('firstName')?.toString().trim()
    const lastName = form.get('lastName')?.toString().trim()
    const email = form.get('email')?.toString().trim()
    const phone = form.get('phone')?.toString().trim()

    if (!firstName || !email) {
      setError('Укажите имя и email для связи по заказу.')
      return
    }

    submissionLock.current = true
    setSubmitting(true)
    try {
      const buyer = { name: [firstName, lastName].filter(Boolean).join(' '), email, phone }
      const { orderId, orderNumber, subtotal: sub, fee: f, total: t } = await createOrder({
        event,
        selections,
        buyer,
        userId: user?.id,
      })

      // No client-side simulated payment: a new order is always pending.
      // Only a trusted backend/administrator may confirm the real transfer.
      navigate('/checkout/confirmation', {
        state: {
          eventId, selections, subtotal: sub, fee: f, total: t,
          orderId, orderNumber, buyerEmail: email, buyerName: buyer.name,
          pending: true,
        },
        replace: true,
      })
    } catch (err) {
      setError('Не удалось завершить оформление. Проверьте раздел заказов в личном кабинете перед повторной попыткой.')
      submissionLock.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SimpleHeader note="Безопасное оформление заказа" action={{ label: '✕ Отмена', to: '/' }} />
      <StepIndicator />

      <form
        onSubmit={handlePay}
        className="max-w-[1200px] mx-auto w-full px-5 sm:px-12 py-8 sm:py-10 pb-14 sm:pb-[72px] grid lg:grid-cols-[1.5fr_1fr] gap-8 sm:gap-12 items-start"
      >
        {/* LEFT: FORM */}
        <div>
          <div className="text-lg sm:text-xl font-bold text-ink-2 mb-4 sm:mb-5">Контактные данные</div>
          {!user && <p className="text-sm text-muted mb-4">Войдите в аккаунт, чтобы заполнить данные и сохранить заказ.</p>}
          <fieldset disabled={!user || authLoading || submitting} className="disabled:opacity-60">

          {error && (
            <div className="bg-danger/10 border border-danger/25 text-danger text-sm font-semibold rounded-xl px-4 py-3.5 mb-4">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <label className="block">
              <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">Имя</span>
              <input
                name="firstName"
                defaultValue={profile?.full_name?.split(' ')[0] || ''}
                className="w-full border border-border-2 rounded-[10px] px-4 py-[13px] text-sm text-ink-2 outline-none focus:border-teal"
              />
            </label>
            <label className="block">
              <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">Фамилия</span>
              <input
                name="lastName"
                defaultValue={profile?.full_name?.split(' ').slice(1).join(' ') || ''}
                className="w-full border border-border-2 rounded-[10px] px-4 py-[13px] text-sm text-ink-2 outline-none focus:border-teal"
              />
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 mb-2">
            <label className="block">
              <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">Email</span>
              <input
                type="email"
                name="email"
                defaultValue={profile?.email || user?.email || ''}
                className="w-full border border-border-2 rounded-[10px] px-4 py-[13px] text-sm text-ink-2 outline-none focus:border-teal"
              />
            </label>
            <label className="block">
              <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">Телефон</span>
              <input
                name="phone"
                defaultValue={profile?.phone || ''}
                className="w-full border border-border-2 rounded-[10px] px-4 py-[13px] text-sm text-ink-2 outline-none focus:border-teal"
              />
            </label>
          </div>
          <div className="text-xs text-muted mb-8 sm:mb-9">Email для связи по заказу. После подтверждения оплаты билет будет доступен в личном кабинете.</div>
          </fieldset>

          <div className="text-lg sm:text-xl font-bold text-ink-2 mb-4 sm:mb-5">Способ оплаты</div>
          <div className="border-[1.5px] border-teal bg-teal/[0.06] rounded-xl p-4 flex items-center gap-3">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.6"/><rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.6"/><rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.6"/><path d="M14 14h3v3h4v4h-7z" stroke="currentColor" strokeWidth="1.6"/></svg>
            <div className="flex-1"><div className="text-sm font-semibold text-ink-2">СБП · перевод по QR-коду</div><div className="text-xs text-muted">Подтверждение платежа администратором</div></div>
            <span className="text-teal-deep font-bold" aria-hidden="true">✓</span>
          </div>
          <p className="text-xs text-muted mt-4 leading-relaxed">После оформления вы увидите реквизиты и номер заказа. До подтверждения поступления денег заказ будет ожидать оплаты. Банковская карта недоступна до подключения платёжного сервиса.</p>

        </div>

        {/* RIGHT: ORDER SUMMARY */}
        <div className="lg:sticky lg:top-6 bg-white border border-border rounded-2xl p-6 sm:p-7">
          <div className="text-base font-bold text-ink-2 mb-5">Ваш заказ</div>

          <div className="flex gap-3.5 pb-5 border-b border-border mb-5">
            <div
              className="w-14 h-14 rounded-[10px] shrink-0 flex items-center justify-center"
              style={{ background: `linear-gradient(160deg, ${event.gradient[0]}, ${event.gradient[1]})` }}
            >
              <JetMark size={22} />
            </div>
            <div>
              <div className="text-sm font-semibold text-ink-2 mb-0.5">{event.title}</div>
              <div className="text-xs text-muted">
                {event.date}, {event.time} · {event.venue}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 mb-5">
            {selections.map((s) => (
              <div
                key={s.tierId}
                className="flex items-center justify-between text-sm text-[#4A473F]"
              >
                <span>
                  {s.tierName} × {s.qty}
                </span>
                <span>{(s.price * s.qty).toLocaleString('ru-RU')} ₽</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 pt-4 border-t border-border mb-5">
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Билеты</span>
              <span>{subtotal.toLocaleString('ru-RU')} ₽</span>
            </div>
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Сервисный сбор</span>
              <span>{fee.toLocaleString('ru-RU')} ₽</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-border mb-6">
            <span className="text-[15px] font-semibold text-ink-2">Итого</span>
            <span className="text-[22px] font-bold text-ink-2">{total.toLocaleString('ru-RU')} ₽</span>
          </div>

          {!cartValid ? <div className="text-sm text-danger mb-4" role="alert">Билеты или стоимость изменились. <Link className="underline" to={`/events/${eventId}`}>Выберите билеты заново.</Link></div> : null}
          {authLoading ? <p className="text-sm text-muted text-center mb-4">Проверяем вход…</p> : !user ? (
            <><Link to="/auth" state={{ from: { pathname: '/checkout', state } }} className="block w-full text-center bg-teal text-ink font-semibold text-[15px] py-[15px] rounded-[10px] mb-3 hover:opacity-85">Войти для оформления</Link>
            <p className="text-xs text-muted text-center mb-4">Вход нужен, чтобы заказ и подтверждённый билет сохранились в личном кабинете.</p></>
          ) : <button type="submit" disabled={submitting || !cartValid} className="block w-full text-center bg-teal text-ink font-semibold text-[15px] py-[15px] rounded-[10px] mb-4 hover:opacity-85 transition-opacity disabled:opacity-60">
            {submitting ? 'Оформляем заказ…' : `Оформить заказ на ${total.toLocaleString('ru-RU')} ₽`}
          </button>}
          <div className="text-xs leading-relaxed text-muted text-center">Перевод выполняется в приложении вашего банка. <Link to="/refund" className="underline">Условия возврата</Link>.</div>

        </div>
      </form>

      <MinimalFooter />
    </div>
  )
}

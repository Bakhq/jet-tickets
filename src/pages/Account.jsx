import {walletRows} from '../lib/ticketWallet.js'
import TelegramLink from '../components/TelegramLink.jsx'
import NotificationCenter from '../components/NotificationCenter.jsx'
import {LoyaltyCards} from '../components/Loyalty.jsx'
import VisitorConsent from '../components/VisitorConsent.jsx'
import ActiveHolds from '../components/ActiveHolds.jsx'
import EventTeam from '../components/EventTeam.jsx'
import SaleAlerts from '../components/SaleAlerts.jsx'
import "./Account.css"
import { useLanguage } from '../lib/language.js'
import { ticketQrDataUrl } from '../lib/ticketQr.js'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header.jsx'
import { Footer } from '../components/Footer.jsx'
import JetMark from '../components/JetMark.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { listUserTickets, updateProfile, requestRefund } from '../lib/api.js'
import AccountSecurity from '../components/AccountSecurity.jsx'
import Audience from '../components/Audience.jsx'
import SavedCommunity from '../components/SavedCommunity.jsx'
import MyRegistrations from '../components/MyRegistrations.jsx'
import { downloadTicketPdf } from '../lib/ticketPdf.js'

const SIDE_ITEMS = [
  {key:'team',label:'Команда',icon:()=> <span aria-hidden="true">◎</span>},
  {key:'security',label:'Безопасность',icon:()=> <span aria-hidden="true">▣</span>},
  {key:'loyalty',label:'Мои бонусы',icon:()=> <span aria-hidden="true">☆</span>},
  {key:'notifications',label:'Уведомления',icon:()=> <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>},
  {key:'recommendations',label:'Рекомендации',icon:()=> <span aria-hidden="true">✦</span>},
  {key:'favorites',label:'Избранное',icon:()=> <span aria-hidden="true">♡</span>},
  {key:'follows',label:'Подписки',icon:()=> <span aria-hidden="true">＋</span>},
  { key: 'registrations', label: 'Мои регистрации', icon: () => <span aria-hidden="true">✓</span> },
  {
    key: 'tickets',
    label: 'Мои билеты',
    icon: (active) => (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
        <rect x="4" y="5" width="16" height="14" rx="2" stroke={active ? '#0E9E92' : '#726E63'} strokeWidth="1.6" />
        <line x1="4" y1="10" x2="20" y2="10" stroke={active ? '#0E9E92' : '#726E63'} strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    key: 'profile',
    label: 'Профиль',
    icon: (active) => (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
        <path d="M4 19 C4 15 7.5 13 12 13 C16.5 13 20 15 20 19" stroke={active ? '#0E9E92' : '#726E63'} strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="12" cy="8" r="3.5" stroke={active ? '#0E9E92' : '#726E63'} strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    key: 'payments',
    label: 'Способы оплаты',
    icon: (active) => (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="6" width="18" height="12" rx="2" stroke={active ? '#0E9E92' : '#726E63'} strokeWidth="1.6" />
        <line x1="3" y1="10" x2="21" y2="10" stroke={active ? '#0E9E92' : '#726E63'} strokeWidth="1.6" />
      </svg>
    ),
  },
]

// Ticket statuses that get their own badge color instead of the default teal
// "Оплачено" look — a refund request or a completed refund should read as
// distinct from a normal active ticket at a glance.
const STATUS_BADGE_STYLE = {
  'Ожидает подтверждения оплаты': 'text-amber-text bg-amber-bg',
  'Возврат запрошен': 'text-amber-text bg-amber-bg',
  'Возврат оформлен': 'text-muted-2 bg-[#EDEBE4]',
}

function RefundModal({ ticket, onClose, onSubmitted }) {
  const {t} = useLanguage()

  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleConfirm = async () => {
    setSubmitting(true)
    setError('')
    try {
      const result = await requestRefund(ticket.id, reason.trim() || null)
      if (result?.status !== 'ok') {
        setError('Не удалось оформить запрос. Обновите страницу и попробуйте ещё раз.')
        return
      }
      onSubmitted()
    } catch (err) {
      setError(err.message || 'Не удалось оформить запрос на возврат.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-ink/60 flex items-center justify-center z-50 px-5" onClick={onClose}>
      <div
        className="bg-white rounded-2xl p-6 max-w-[420px] w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-base font-semibold text-ink-2 mb-1.5">{t('Запросить возврат')}</div>
        <div className="text-[13px] text-muted mb-4 leading-relaxed">
          {ticket.eventTitle} {t('· Заказ №')}{ticket.orderNumber}{t('. По вопросам возврата обратитесь к организатору.')}
        </div>
        <label className="block mb-4">
          <span className="block text-[12.5px] font-semibold text-[#4A473F] mb-2">{t('Причина (необязательно)')}</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder={t('Например: не смогу пойти на мероприятие')}
            className="w-full border border-border-2 rounded-[10px] px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal resize-none"
          />
        </label>
        {error && <div className="text-[13px] font-semibold text-danger mb-3.5">{t(error)}</div>}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 border border-border-2 rounded-[10px] py-2.5 text-sm font-semibold text-ink-2 hover:bg-[#F0EEE6] transition-colors disabled:opacity-60"
          >
            {t('Отмена')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="flex-1 bg-ink text-white rounded-[10px] py-2.5 text-sm font-semibold hover:opacity-85 transition-opacity disabled:opacity-60"
          >
            {submitting ? t('Отправляем…') : t('Отправить запрос')}
          </button>
        </div>
      </div>
    </div>
  )
}

function TicketCard({ ticket, group, onRefundRequested }) {
  const {t,lang} = useLanguage()

  const [selected, select] = useState(null)
  const dialog=useRef(null)
  const available=group.filter(item=>!item.checkedIn)
  const current=available.find(item=>item.id===selected)
  const index=available.indexOf(current)
  const number=item=>(lang==='tg'?'Чипта ':'Билет ')+(group.indexOf(item)+1)+(lang==='tg'?' аз ':' из ')+group.length
  const showQR=Boolean(current)
  useEffect(()=>{
    if(!showQR)return
    const node=dialog.current
    if(node.showModal)node.showModal()
    else node.setAttribute('open','')
    const escape=e=>{if(e.key==='Escape')select(null)}
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('keydown',escape);node.close?.()}
  },[showQR])
  const [showRefund, setShowRefund] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const canShowTicket = ticket.rawStatus === 'paid'
  const handleDownload = async () => {
    if (!canShowTicket) return
    setDownloading(true)
    try {
      await downloadTicketPdf({
        id: ticket.id,
        eventTitle: ticket.eventTitle,
        dateLine: ticket.date,
        venue: ticket.venue,
        tierLine: `${ticket.tier} × ${ticket.qty}`,
        orderNumber: ticket.orderNumber,
        buyerName: ticket.buyerName,
        totalLabel: ticket.total ? `${ticket.total.toLocaleString('ru-RU')} ₽` : null,
        status: ticket.status,
        coverImageUrl: ticket.coverImageUrl,
        gradient: ticket.gradient,
      })
    } catch {
      alert(t('Не удалось сформировать PDF-билет. Попробуйте ещё раз.'))
    } finally {
      setDownloading(false)
    }
  }
  // Generate the ticket QR locally; never transmit its identifier.
  const qrUrl = canShowTicket && showQR ? ticketQrDataUrl(current.id) : null
  const badgeClass = STATUS_BADGE_STYLE[ticket.status] || 'text-teal-deep bg-teal/[0.12]'

  return (
    <>
      <div className="j-pass bg-white border border-border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 hover:shadow-[0_12px_28px_rgba(11,10,13,0.06)] transition-shadow">
        <div className="flex gap-4">
          <div
            className="w-14 h-14 rounded-xl shrink-0 flex items-center justify-center"
            style={{ background: `linear-gradient(160deg, ${ticket.gradient[0]}, ${ticket.gradient[1]})` }}
          >
            <JetMark size={28} />
          </div>
          <div className="flex-1 min-w-0 break-words sm:hidden">
            <div className="text-base font-semibold text-ink-2 mb-1">{ticket.eventTitle}</div>
            <div className="text-[13px] text-muted mb-1.5">
              {ticket.date} · {ticket.venue}
            </div>
            <div className="text-[13px] text-muted-2">
              {group.length>1&&canShowTicket&&<strong>{number(ticket)} · </strong>}{ticket.tier} × {ticket.qty} {t('· Заказ №')}{ticket.orderNumber}
            </div>
          </div>
        </div>
        <div className="hidden sm:block flex-1">
          <div className="text-base font-semibold text-ink-2 mb-1">{ticket.eventTitle}</div>
          <div className="text-[13px] text-muted mb-1.5">
            {ticket.date} · {ticket.venue}
          </div>
          <div className="text-[13px] text-muted-2">
            {group.length>1&&canShowTicket&&<strong>{number(ticket)} · </strong>}{ticket.tier} × {ticket.qty} {t('· Заказ №')}{ticket.orderNumber}
          </div>
        </div>
        <div className="jet-ticket-actions flex items-center justify-between sm:contents">
          <span className={`inline-block text-[11px] font-semibold tracking-wide uppercase px-[11px] py-[5px] rounded-md shrink-0 ${badgeClass}`}>
            {ticket.checkedIn&&canShowTicket?(lang==='tg'?'Ворид шуд':'Вход отмечен'):t(ticket.status)}
          </span>
          <div className="jet-ticket-action-group flex gap-2.5 shrink-0">
            {/* A pending manual-payment order has no ticket yet — the QR and PDF
                only make sense once the admin confirms the transfer and the
                order has a trusted server-side paid status. */}
            {!canShowTicket ? (
              <span className="text-[12.5px] sm:text-[13px] text-muted-light italic">
                {ticket.rawStatus === 'pending' ? t('Билет откроется после подтверждения оплаты') : t('QR-код и PDF недоступны для этого статуса')}
              </span>
            ) : (
              <>
                {!ticket.checkedIn && ticket.canRequestRefund && <Link to="/help?topic=payment" className="border border-border-2 rounded-[9px] px-3 py-2.5 text-[12px] font-semibold">{t('Вопрос по заказу')}</Link>}
                {!ticket.checkedIn&&<button
                  type="button" onClick={()=>select(ticket.id)}
                  className="border border-border-2 rounded-[9px] px-3.5 sm:px-4 py-2.5 text-[12.5px] sm:text-[13px] font-semibold text-ink-2 hover:bg-[#F0EEE6] transition-colors"
                >
                  {t('QR-код')}
                </button>}
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="bg-ink text-white rounded-[9px] px-3.5 sm:px-4 py-2.5 text-[12.5px] sm:text-[13px] font-semibold hover:opacity-85 transition-opacity disabled:opacity-60"
                >
                  {downloading ? t('Формируем…') : t('Скачать PDF')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {canShowTicket && showQR && (
        <dialog ref={dialog} aria-label={t('QR-код билета')} className="j-qr bg-white rounded-2xl p-5 text-center backdrop:bg-black/70"
          style={{position:'fixed',margin:'auto',width:'min(92vw,360px)',maxHeight:'90vh',overflowY:'auto',zIndex:9999}}
          onClick={e=>{if(e.target===e.currentTarget)select(null)}}>
          <div>
            <h2 className="font-semibold text-ink-2">{current.eventTitle}</h2>
            <p aria-live="polite" className="text-sm my-2 text-ink-2">{number(current)} · {t('Заказ №')}{current.orderNumber}</p>
            {qrUrl?<img src={qrUrl} width="240" height="240" className="mx-auto bg-white" alt={t('QR-код билета')+' '+current.orderNumber}/>:<p role="status">{t('QR-код билета недоступен')}</p>}
            {available.length>1&&<div className="flex gap-2 mt-3">
              <button className="flex-1 border rounded-xl py-3 disabled:opacity-40 text-ink-2" disabled={index===0} onClick={()=>select(available[index-1].id)}>← {lang==='tg'?'Қаблӣ':'Назад'}</button>
              <button className="flex-1 border rounded-xl py-3 disabled:opacity-40 text-ink-2" disabled={index===available.length-1} onClick={()=>select(available[index+1].id)}>{lang==='tg'?'Баъдӣ':'Далее'} →</button>
            </div>}
            <button type="button" onClick={()=>select(null)} className="mt-3 w-full rounded-xl py-3 font-semibold" style={{background:'#83ecd6',color:'#07362e'}}>{t('Закрыть')}</button>
          </div>
        </dialog>
      )}

      {showRefund && (
        <RefundModal
          ticket={ticket}
          onClose={() => setShowRefund(false)}
          onSubmitted={() => {
            setShowRefund(false)
            onRefundRequested()
          }}
        />
      )}
    </>
  )
}

function ProfileSection() {
  const {t,lang} = useLanguage()

  const { user, profile } = useAuth()
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)

  // The form only ever reflects the profile that was loaded when this
  // section first mounted; if it changes under us (e.g. another tab), pick
  // up the fresh values rather than silently overwrite them on next save.
  useEffect(() => {
    setFullName(profile?.full_name || '')
    setPhone(profile?.phone || '')
  }, [profile?.full_name, profile?.phone])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    setMessage(null)
    try {
      await updateProfile(user.id, { full_name: fullName.trim() || null, phone: phone.trim() || null })
      setMessage({ type: 'ok', text: 'Изменения сохранены.' })
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Не удалось сохранить изменения.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white border border-border rounded-2xl p-5 sm:p-7 max-w-[520px]">
      <div className="text-base sm:text-lg font-bold text-ink-2 mb-5">{t('Личные данные')}</div>

      {message && (
        <div
          className={`text-[13px] font-semibold rounded-xl px-3.5 py-3 mb-4 ${
            message.type === 'ok'
              ? 'bg-teal/[0.12] border border-teal/30 text-teal-deep'
              : 'bg-danger/10 border border-danger/25 text-danger'
          }`}
        >
          {t(message.text)}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="block">
          <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">{t('Имя')}</span>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full border border-border-2 rounded-[10px] px-4 py-[13px] text-sm text-ink-2 outline-none focus:border-teal"
          />
        </label>
        <label className="block">
          <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">{t('Телефон')}</span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+7 900 000-00-00"
            className="w-full border border-border-2 rounded-[10px] px-4 py-[13px] text-sm text-ink-2 outline-none focus:border-teal"
          />
        </label>
        <label className="block">
          <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">Email</span>
          <input
            value={profile?.email || user?.email || ''}
            disabled
            className="w-full border border-border-2 rounded-[10px] px-4 py-[13px] text-sm text-muted bg-[#F5F3EF] outline-none"
          />
          <span className="block text-[11.5px] text-muted-light mt-1.5">
            {t('Email нельзя изменить здесь — он привязан к входу в аккаунт.')}
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="self-start bg-teal text-ink font-semibold text-sm px-5 py-3 rounded-[10px] hover:opacity-85 transition-opacity disabled:opacity-60"
        >
          {saving ? t('Сохраняем…') : t('Сохранить изменения')}
        </button>
      </form>
      <Link to="/delete-account" className="block mt-6 text-red-700 underline">{lang==='tg'?'Нест кардани ҳисоб':'Удалить аккаунт'}</Link>
    </div>
  )
}

function PaymentsSection() {
  const {t} = useLanguage()

  return (
    <div className="bg-white border border-border rounded-2xl p-5 sm:p-7 max-w-[520px] text-center">
      <div className="w-11 h-11 rounded-full bg-[#F0EEE6] flex items-center justify-center mx-auto mb-4">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="6" width="18" height="12" rx="2" stroke="#726E63" strokeWidth="1.6" />
          <line x1="3" y1="10" x2="21" y2="10" stroke="#726E63" strokeWidth="1.6" />
        </svg>
      </div>
      <div className="text-[15px] font-semibold text-ink-2 mb-1.5">{t('Оплата временно недоступна')}</div>
      <div className="text-[13px] leading-relaxed text-muted">
        {t('Бесплатная регистрация не требует оплаты или банковских реквизитов. Историю прежних заказов можно посмотреть в разделе «Мои билеты».')}
      </div>
    </div>
  )
}

export default function Account() {
  const {t,lang} = useLanguage()

  const [params, setParams] = useSearchParams()
  const section = ['loyalty','team','tickets','registrations','profile','payments','favorites','follows','notifications','recommendations','security'].includes(params.get('section')) ? params.get('section') : 'registrations'
  const setSection = (value) => setParams({section:value})
  const [tab, setTab] = useState('upcoming')
  const [tickets, setTickets] = useState({ upcoming: [], past: [] })
  const [loading, setLoading] = useState(true)
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()

  const [ticketError, setTicketError] = useState(false)
  const [ticketAttempt, retryTickets] = useState(0)
  const loadTickets = () => retryTickets(n => n + 1)

  useEffect(() => {
    if (!user || section !== 'tickets') return
    let active = true
    setLoading(true)
    setTicketError(false)
    listUserTickets(user.id)
      .then((data) => active && setTickets(data))
      .catch(() => active && setTicketError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [user?.id,ticketAttempt,section])

  const [query,search]=useState('')
  const list = tab === 'upcoming' ? tickets.upcoming : tickets.past
  const [filter,setFilter]=useState('all')
  function switchTab(next){
    setTab(next)
    setFilter('all')
  }
  const matches=walletRows(list,query)
  const otherTab=tab==='upcoming'?'past':'upcoming'
  const otherCount=query.trim()?walletRows(tickets[otherTab],query).length:0
  const options=[
    ['all',lang==='tg'?'Ҳама':'Все',()=>true],
    ...(tab==='upcoming'?[['ready',lang==='tg'?'Барои даромад':'Для входа',item=>item.rawStatus==='paid'&&!item.checkedIn]]:[]),
    ['pending',lang==='tg'?'Дар интизори пардохт':'Ожидают оплаты',item=>item.rawStatus==='pending'],
    ['used',lang==='tg'?'Ворид шуд':'Вход отмечен',item=>item.rawStatus==='paid'&&item.checkedIn],
    ['refund',lang==='tg'?'Баргардонидан':'Возвраты',item=>['refunded','refund_requested'].includes(item.rawStatus)]
  ]
  const rows=matches.filter(({ticket})=>options.find(([key])=>key===filter)[2](ticket))
  const initials = (profile?.full_name || user?.email || '?')[0].toUpperCase()
  const fullName = profile?.full_name || user?.email || t('Аккаунт')

  const sectionTitle = { loyalty:lang==='tg'?'Холҳои ман':'Мои бонусы',team:t('Команда'),security:t('Безопасность'),notifications:t('Уведомления'),recommendations:t('Рекомендации'),favorites:t('Избранное'),follows:t('Подписки'), registrations: t('Мои регистрации'), tickets: t('Мои билеты'), profile: t('Профиль'), payments: t('Способы оплаты') }[section]

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  return (
    <div className="jet-account min-h-screen flex flex-col">
      <Header variant="account" />
      <div className="text-center p-4"><Link className="underline" to="/account/concert-ticket">{lang==='tg'?'Консерти хонагӣ · Фармоиши ман':'Квартирник · Проверить заказ'}</Link></div>

      <div className="max-w-[1200px] mx-auto w-full px-5 sm:px-12 py-6 sm:py-10 flex flex-col lg:flex-row items-start gap-6 lg:gap-10">
        {/* SIDEBAR */}
        <nav aria-label={t('Разделы личного кабинета')} className="jet-account-nav w-full lg:w-[220px] shrink-0 flex flex-row lg:flex-col gap-2 lg:gap-0.5 overflow-x-auto no-scrollbar">
          <div className="hidden lg:flex items-center gap-2.5 py-5 px-1">
            <div className="w-11 h-11 rounded-full bg-teal-band text-teal text-base font-bold flex items-center justify-center">
              {initials}
            </div>
            <div>
              <div className="text-[15px] font-semibold text-ink-2">{fullName}</div>
              <div className="text-xs text-muted">{profile?.email || user?.email}</div>
            </div>
          </div>
          {SIDE_ITEMS.map((item) => (
            <button
              key={item.key}
              aria-current={item.key===section?"page":undefined}
              onClick={() => {
                setSection(item.key)
                if (item.key === 'tickets') switchTab('upcoming')
              }}
              className={`shrink-0 flex items-center gap-2.5 rounded-[10px] px-3.5 py-3 text-sm font-semibold transition-colors ${
                item.key === section ? 'bg-teal/10 text-teal-deep' : 'text-[#4A473F] hover:bg-[#F0EEE6]'
              }`}
            >
              {item.icon(item.key === section)}
              {item.key==='loyalty'?(lang==='tg'?'Холҳои ман':'Мои бонусы'):t(item.label)}
            </button>
          ))}
          <button
            onClick={handleSignOut}
            className="shrink-0 flex items-center gap-2.5 rounded-[10px] px-3.5 py-3 text-sm font-semibold text-muted lg:mt-3"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
              <path d="M9 5 L4 12 L9 19" stroke="#8A8578" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="4" y1="12" x2="20" y2="12" stroke="#8A8578" strokeWidth="1.6" />
            </svg>
            {t('Выйти')}
          </button>
        </nav>

        {/* CONTENT */}
        <div className="j-wallet flex-1 w-full min-w-0">
          {profile?.full_name?.trim() && <p className="j-welcome">{lang==="tg"?"Салом":"Здравствуйте"}, {profile.full_name.trim().split(/\s+/)[0]}!</p>}
          <h1 key={section} className="text-2xl sm:text-[30px] font-bold tracking-tight text-ink-2 mb-5 sm:mb-6">
            {sectionTitle}
          </h1>

          {['tickets','registrations','payments'].includes(section)&&<Link className="inline-block underline mb-4 text-teal-deep" to={'/help?topic='+({tickets:'ticket',registrations:'registration',payments:'payment'}[section])}>{lang==='tg'?'Кумак ба тамошобинон':'Помощь по разделу'} ↗</Link>}
          {section === 'tickets' && (
            <>
              {user && !user.is_anonymous && <ActiveHolds key={user.id} />}
              <div className="flex gap-5 sm:gap-7 border-b border-border mb-5 sm:mb-7">
                <button
                  aria-pressed={tab==='upcoming'}
                  onClick={() => switchTab('upcoming')}
                  className={`text-sm font-semibold pb-3 border-b-2 -mb-px transition-colors ${
                    tab === 'upcoming' ? 'text-ink-2 border-teal' : 'text-muted border-transparent'
                  }`}
                >
                  {t('Предстоящие (')}{loading||ticketError?'…':tickets.upcoming.length})
                </button>
                <button
                  aria-pressed={tab==='past'}
                  onClick={() => switchTab('past')}
                  className={`text-sm font-semibold pb-3 border-b-2 -mb-px transition-colors ${
                    tab === 'past' ? 'text-ink-2 border-teal' : 'text-muted border-transparent'
                  }`}
                >
                  {t('Прошедшие (')}{loading||ticketError?'…':tickets.past.length})
                </button>
              </div>

              {!loading&&!ticketError&&<div className="flex flex-wrap gap-3 items-center my-4">
                <input type="search" value={query} onChange={e=>search(e.target.value)} aria-label={lang==='tg'?'Ҷустуҷӯи чипта':'Поиск билетов'} placeholder={lang==='tg'?'Чорабинӣ ё рақами фармоиш':'Событие, место или № заказа'} className="min-w-0 flex-1 border border-border rounded-xl p-3 text-base bg-transparent text-ink-2"/>
                <button className="underline py-3 text-sm" onClick={loadTickets}>{lang==='tg'?'Навсозӣ':'Обновить'}</button>
              </div>}
              {!loading&&!ticketError&&<>
                {(list.length>1||filter!=='all')&&<div className="flex flex-wrap gap-2 mb-4">
                  {options.map(([key,label,accept])=>{
                    const count=matches.filter(({ticket})=>accept(ticket)).length
                    if(!count&&key!=='all'&&filter!==key)return null
                    return <button key={key} type="button" aria-pressed={filter===key} onClick={()=>setFilter(key)}
                      className="border border-border rounded-xl px-3 py-3 text-sm"
                      style={filter===key?{background:'#07554b',color:'white'}:undefined}>{label} · {count}</button>
                  })}
                </div>}
                {otherCount>0&&<button className="underline py-3 mb-2" onClick={()=>switchTab(otherTab)}>
                  {otherTab==='past'?t('Прошедшие ('):t('Предстоящие (')}{otherCount}) ↗
                </button>}
              </>}
              {loading ? (
                <div className="text-sm text-muted py-8 text-center">{t('Загружаем билеты…')}</div>
              ) : ticketError ? (
                <div role="alert" className="py-5 text-center">
                  <p>{lang==='tg'?'Чиптаҳо бор нашуданд.':'Не удалось загрузить билеты.'}</p>
                  <button className="underline py-3" onClick={loadTickets}>{t('Повторить попытку')}</button>
                </div>
              ) : list.length === 0 ? (
                <div className="text-sm text-muted py-8 text-center">
                  {tab === 'upcoming' ? t('Предстоящих билетов для входа пока нет.') : t('Пока нет прошедших билетов.')}
                  <div className="flex flex-wrap justify-center gap-4 mt-4">
                    <Link className="underline py-3" to="/catalog">{t('Вся афиша')}</Link>
                    <Link className="underline py-3" to="/account?section=registrations">{t('Мои регистрации')}</Link>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3.5 sm:gap-4">
                  {!rows.length&&<p role="status">{lang==='tg'?'Чипта ёфт нашуд':'Билеты не найдены'} · <button className="underline py-3" onClick={()=>{search('');setFilter('all')}}>{lang==='tg'?'Тоза кардан':'Сбросить поиск'}</button></p>}
                  {rows.map(({ticket,group}) => (
                    <TicketCard key={ticket.id} ticket={ticket} group={group} onRefundRequested={loadTickets} />
                  ))}
                </div>
              )}
            </>
          )}

          {section === 'registrations' && user && <MyRegistrations key={user.id} userId={user.id}/>}
          {section === 'favorites' && user && <SavedCommunity key={user.id+section} uid={user.id} kind={section}/>}
          {section === 'follows' && user && <><h3 className="text-lg font-semibold mb-3">{t('Артисты')}</h3><SavedCommunity key={user.id+'artists'} uid={user.id} kind="artists"/><h3 className="text-lg font-semibold mt-8 mb-3">{t('Организаторы')}</h3><SavedCommunity key={user.id+'follows'} uid={user.id} kind="follows"/></>}
          {section==="notifications" && user && !user.is_anonymous && <NotificationCenter key={'NotificationCenter:'+user.id} uid={user.id}/>}
          {section==="notifications" && <Link className="inline-action my-4" to="/account?section=loyalty">{lang==='tg'?'Холҳои ман':'Мои бонусы'} ↗</Link>}
          {section==="loyalty" && user && !user.is_anonymous && <LoyaltyCards key={"loyalty"+user.id}/>}
          {section==="notifications" && user && !user.is_anonymous && <VisitorConsent key={'VisitorConsent:'+user.id}/>}
          {section==='notifications' && user && !user.is_anonymous && <SaleAlerts key={'SaleAlerts:'+user.id} uid={user.id}/>}
          {section==='recommendations' && user && <Audience key={user.id+section} uid={user.id} mode={section}/>}
          {section === 'security' && user && <AccountSecurity key={user.id}/>}
          {section==='team' && user && <EventTeam key={user.id} uid={user.id}/>}
          {section === 'profile' && <>{user && <TelegramLink key={user.id} lang={lang} organizer={profile?.role==='organizer'}/>}<ProfileSection /></>}
          {section === 'payments' && <PaymentsSection />}
        </div>
      </div>

      <Footer />
    </div>
  )
}

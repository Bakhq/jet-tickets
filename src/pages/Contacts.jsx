import {useLanguage} from '../lib/language.js'
import {Link} from 'react-router-dom'
import {supportEmail} from '../lib/help.js'
import StaticPage from '../components/StaticPage.jsx'

const descriptions=['Саволҳо дар бораи чиптаҳо, пардохт, бозгашти маблағ, нашри чорабиниҳо ва тарифҳо.','Агар занг задан қулайтар бошад.','Саволҳои кӯтоҳ ва вазъи фармоиш.','Ҳар вақт нависед.']
const CHANNELS = [
  {
    title: 'Email',
    desc: 'Вопросы по билетам, оплате и возврату — а также по размещению событий и тарифам для организаторов.',
    value: supportEmail,
    href: 'mailto:'+supportEmail,
  },
  {
    title: 'Телефон',
    desc: 'Если удобнее позвонить.',
    value: '+7 901 332-04-04',
    href: 'tel:+79013320404',
  },
  {
    title: 'Telegram',
    desc: 'Быстрые вопросы и статус заказа.',
    value: '@Bakh_Q',
    href: 'https://t.me/Bakh_Q',
  },
  {
    title: 'WhatsApp',
    desc: 'Пишите в любое время.',
    value: '+7 901 332-04-04',
    href: 'https://wa.me/79013320404',
  },
]

export default function Contacts() {
  const {lang,t}=useLanguage()
  const tj=lang==='tg'
  return (
    <StaticPage lang={lang} title={t('Контакты')} lead={tj?'Дар давоми як рӯзи корӣ ба почтаи электронӣ, Telegram ё WhatsApp ҷавоб медиҳем.':'Отвечаем в течение рабочего дня по почте, в Telegram или WhatsApp.'}>
      <Link to="/help" className="underline text-teal-deep">{tj?'Кумак бо чипта ва сабти ном':'Помощь с билетами и регистрацией'} ↗</Link>
      <div className="grid sm:grid-cols-2 gap-4">
        {CHANNELS.map((c,i) => (
          <div key={c.title} className="bg-card border border-border rounded-2xl p-5">
            <div className="text-sm font-semibold text-ink-2 mb-1">{c.title}</div>
            <p className="text-[13px] text-muted mb-3">{tj?descriptions[i]:c.desc}</p>
            <a href={c.href} className="text-teal-deep font-medium hover:underline break-all">
              {c.value}
            </a>
          </div>
        ))}
      </div>
      <p className="text-muted-2">
        {tj?'Барои санҷиши фармоиш рақами онро нависед. Рамзи QR, маълумоти корт ва рамзҳои паёмакро нафиристед.':'Для проверки заказа укажите его номер. Не отправляйте QR-код билета, данные карты и коды из СМС.'}
      </p>
    </StaticPage>
  )
}

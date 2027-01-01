import { useLanguage } from '../lib/language.js'
import { Link } from 'react-router-dom'
import JetLogo from './JetLogo.jsx'

const copyrightYear=new Intl.DateTimeFormat('ru-RU',{year:'numeric',timeZone:'Europe/Moscow'}).formatToParts(new Date()).find(part=>part.type==='year').value

const COLUMNS = [
  {
    title: 'Компания',
    links: [
      ['Почему Jetūna?', '/why'],
      ['О нас', '/about'],
      ['Вакансии', '/careers'],
      ['Контакты', '/contacts'],
      ['Помощь зрителям', '/help'],
      ['Установить приложение', '/install'],
    ],
  },
  {
    title: 'Афиша',
    links: [
      ['Мероприятия', '/catalog'],
      ['Бесплатная регистрация', '/catalog?free=1'],
      ['Сообщество', '/community'],
      ['Календарь', '/calendar'],
      ['Архив событий', '/archive'],
      ['Площадки', '/venues'],
      ['Артисты', '/artists'],
      ['Избранное', '/favorites'],
      ['Возврат билета', '/refund'],
    ],
  },
  {
    title: 'Организаторам',
    links: [
      ['Возможности платформы', '/organizers'],
      ['Тарифы и калькулятор', '/pricing'],
      ['Кабинет организатора', '/organizer'],

    ],
  },
]

// full footer used on Home, Catalog, EventDetail, Account
export function Footer({tagline}) {
  const {t,lang} = useLanguage()
  return (
    <footer className="premium-footer bg-ink px-5 sm:px-12 pt-10 sm:pt-16 pb-8">
      <div className="max-w-[1344px] mx-auto">
        <div className="grid grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] gap-8 sm:gap-10 mb-10 sm:mb-12">
          <div className="col-span-2 lg:col-span-1">
            <Link state={{fromFooter:true}} to="/" className="inline-flex items-center mb-3.5">
              <JetLogo dark size={31} textClass="text-2xl"/>
            </Link>
            <div className="text-sm text-muted-dark max-w-[260px] leading-relaxed">
              {tagline ?? t('Афиша концертов и встреч в России.')}
            </div>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <div className="text-[12px] sm:text-[13px] font-semibold tracking-widest uppercase text-muted-dark mb-3">
                {t(col.title)}
              </div>
              <div className="flex flex-col gap-[9px] sm:gap-2.5">
                {col.links.map(([label, to]) => (
                  <Link
                    state={{fromFooter:true}}
                    key={label}
                    to={to}
                    className="text-sm text-muted-light hover:text-cream transition-colors premium-footer-link"
                  >
                    {to==='/venues'&&lang==='tg'?'Маконҳо':to==='/why'&&lang==='tg'?'Чаро Jetūna?':to==='/help'&&lang==='tg'?'Кумак ба тамошобинон':t(label)}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-white/[0.08] pt-5 sm:pt-6 flex flex-col sm:flex-row items-start sm:items-center sm:justify-between gap-3.5">
          <div className="text-[13px] text-muted-dark order-3 sm:order-1">
            © 2026–{copyrightYear} Jetūna. {t('Все права защищены.')}
          </div>
          <div className="order-1 sm:order-2">
            
          </div>
          <div className="flex gap-4.5 sm:gap-6 order-2 sm:order-3">
            <Link state={{fromFooter:true}} to="/terms" className="text-[13px] text-muted-dark hover:text-cream transition-colors">
              {t('Условия использования')}
            </Link>
            <Link state={{fromFooter:true}} to="/privacy" className="text-[13px] text-muted-dark hover:text-cream transition-colors">
              {t('Политика конфиденциальности')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

// minimal footer used on Checkout / OrderConfirmation
export function MinimalFooter() {
  const {t} = useLanguage()
  return (
    <footer className="border-t border-border px-5 sm:px-12 py-6 flex flex-col sm:flex-row items-start sm:items-center sm:justify-between gap-2.5">
      <div className="text-[13px] text-muted">© 2026–{copyrightYear} Jetūna. {t('Все права защищены.')}</div>
      <div className="flex gap-4.5 sm:gap-6">
        <Link state={{fromFooter:true}} to="/terms" className="text-[13px] text-muted">
          {t('Условия использования')}
        </Link>
        <Link state={{fromFooter:true}} to="/privacy" className="text-[13px] text-muted">
          {t('Политика конфиденциальности')}
        </Link>
      </div>
    </footer>
  )
}

import { Link } from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'

function Section({ title, children }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-ink-2 mb-2">{title}</h2>
      <div className="text-muted-2 flex flex-col gap-2">{children}</div>
    </section>
  )
}

export default function Terms() {
  return (
    <StaticPage
      title="Условия использования"
      lead="Jetūna публикует афишу событий памирского сообщества. Продажи билетов пока закрыты."
    >
      <Section title="1. Что такое Jetūna">
        <p>
          В афише можно найти мероприятие, посмотреть условия участия и добавить встречу в календарь. За программу, время и место отвечает организатор.
        </p>
      </Section>
      <Section title="2. Аккаунт">
        <ul className="list-disc pl-5 flex flex-col gap-1.5">
          <li>Для доступа к личному кабинету нужна регистрация.</li>
          <li>Вы отвечаете за сохранность доступа к своему аккаунту и почте, указанной при регистрации.</li>
          <li>Данные в профиле (имя, телефон) должны быть достоверными.</li>
        </ul>
      </Section>
      <Section title="3. Покупка билета">
        <p>
          Цена на странице события указана для информации. Сайт не принимает оплату. Бесплатная регистрация доступна только на событиях, где её открыл организатор. Запись не гарантирует место.
        </p>
      </Section>
      <Section title="4. Организаторам">
        <p>
          Разместить событие может зарегистрированный организатор. Организатор отвечает за
          точность описания события, наличие мест по каждому тарифу и соблюдение правил
          возврата — подробнее на странице{' '}
          <Link to="/refund" className="text-teal-deep font-medium hover:underline">
            «Возврат билета»
          </Link>
          . Комиссия сервиса описана на странице{' '}
          <Link to="/pricing" className="text-teal-deep font-medium hover:underline">
            «Тарифы»
          </Link>
          .
        </p>
      </Section>
      <Section title="5. Отмена и перенос событий">
        <p>
          При изменении даты проверьте актуальные сведения на странице события и обновите запись в календаре. По вопросам возврата см. раздел{' '}
          <Link to="/refund" className="text-teal-deep font-medium hover:underline">
            «Возврат билета»
          </Link>
          .
        </p>
      </Section>
      <Section title="6. Изменение условий">
        <p>
          Мы можем обновлять эти условия по мере развития сервиса. Действующая версия всегда
          доступна на этой странице.
        </p>
      </Section>
    </StaticPage>
  )
}

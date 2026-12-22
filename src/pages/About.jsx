import { Link } from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'

export default function About() {
  return (
    <StaticPage
      title="О нас"
      lead="Jetūna — афиша событий памирского сообщества в России."
    >
      <section>
        <h2 className="text-lg font-semibold text-ink-2 mb-2">Что мы делаем</h2>
        <p className="text-muted-2">
          Ищите концерты, культурные вечера и встречи в своём городе. Сохраняйте афиши в избранном и добавляйте события в календарь. Если организатор открыл бесплатную регистрацию, записаться можно на странице события.</p>
      </section>
      <section>
        <h2 className="text-lg font-semibold text-ink-2 mb-2">Для организаторов</h2>
        <p className="text-muted-2">
          Создайте афишу и отправьте её на модерацию. После одобрения событие появится в каталоге.</p>
      </section>
      <section>
        <h2 className="text-lg font-semibold text-ink-2 mb-2">Где мы сейчас</h2>
        <p className="text-muted-2">
          Продажа билетов временно недоступна. Если у вас есть вопросы, свяжитесь с нами через раздел{' '}<Link to="/contacts" className="text-teal-deep font-medium hover:underline">
            «Контакты»
          </Link>.</p>
      </section>
    </StaticPage>
  )
}

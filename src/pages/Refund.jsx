import {Link} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'

export default function Refund(){
  return <StaticPage title="Возврат билета" lead="По заказу на «Квартирник» обратитесь к организатору через раздел «Контакты». Возврат обрабатывается вручную.">
    <section>
      <h2 className="text-lg font-semibold mb-2">Если вы оплатили билет</h2>
      <p>Для заказа по СБП укажите код заказа, событие и дату. Если деньги списаны, а билет ещё не получен, не повторяйте перевод. <Link className="underline" to="/contacts">Контакты организатора</Link>. Если вы купили билет на другой площадке, обратитесь к её службе поддержки.</p>
    </section>
    <section>
      <h2 className="text-lg font-semibold mb-2">Если нужна помощь Jetūna</h2>
      <p>Напишите в <Link className="underline" to="/help?topic=refund">поддержку</Link>. Укажите название и дату события, а также номер заказа, если он есть. Не отправляйте QR-код билета, данные карты или коды из СМС.</p>
    </section>
  </StaticPage>
}

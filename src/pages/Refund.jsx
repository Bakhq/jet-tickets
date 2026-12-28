import {Link} from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'

export default function Refund(){
  return <StaticPage title="Возврат билета" lead="Продажа билетов на Jetūna временно закрыта. Сайт не оформляет автоматические возвраты.">
    <section>
      <h2 className="text-lg font-semibold mb-2">Если вы оплатили билет</h2>
      <p>Проверьте, кто указан продавцом в чеке или письме о покупке. Если вы купили билет на другой площадке, обратитесь к её службе поддержки.</p>
    </section>
    <section>
      <h2 className="text-lg font-semibold mb-2">Если нужна помощь Jetūna</h2>
      <p>Напишите в <Link className="underline" to="/help?topic=refund">поддержку</Link>. Укажите название и дату события, а также номер заказа, если он есть. Не отправляйте QR-код билета, данные карты или коды из СМС.</p>
    </section>
  </StaticPage>
}

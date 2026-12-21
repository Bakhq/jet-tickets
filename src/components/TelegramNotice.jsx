import {Link} from 'react-router-dom'
import {telegramUrl} from '../lib/telegram.js'
export default function TelegramNotice({event}){
 const url=telegramUrl(event?.dbId)
 return <aside className="telegram-notice"><div><span className="telegram-kicker">Telegram</span><h2>{event?'Не пропустите мероприятие':'Афиша в Telegram'}</h2><p>{event?'Получите напоминание примерно за сутки до начала. Подписку можно отменить в боте.':'Обновления афиши и напоминания о выбранных мероприятиях, без привязки к аккаунту.'}</p></div>{url?<a className="primary-action" href={url} target="_blank" rel="noopener noreferrer">{event?'Напомнить в Telegram':'Открыть бота'}</a>:<Link to="/telegram" className="secondary-action">Как это будет работать</Link>}</aside>
}

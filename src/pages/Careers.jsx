import {useLanguage} from '../lib/language.js'
import { Link } from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'

export default function Careers() {
  const {lang,t}=useLanguage()
  const tj=lang==='tg'
  return (
    <StaticPage lang={lang} title={t('Вакансии')} lead={tj?'Дар ин ҷо мо ҷойҳои нави кориро нашр мекунем.':'Здесь мы публикуем новые вакансии.'}>
      <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 text-center">
        <div className="text-base font-semibold text-ink-2 mb-2">{tj?'Ҳоло ҷойи кори холӣ нест':'Открытых вакансий пока нет'}</div>
        <p className="text-muted-2 max-w-[420px] mx-auto">
          {tj?'Вақте ки ба даста кормандони нав лозим мешаванд, шартҳои корро дар ин саҳифа ҷойгир мекунем.':'Когда откроем набор, здесь появятся описание задач и условия работы.'}
        </p>
      </div>
      <p className="text-muted-2">
        {tj?'Барои пешниҳоди ҳамкорӣ ба мо нависед.':'Предложения о сотрудничестве можно отправить через раздел'}{' '}
        <Link to="/contacts" className="text-teal-deep font-medium hover:underline">
          «{t('Контакты')}»
        </Link>
        .
      </p>
    </StaticPage>
  )
}

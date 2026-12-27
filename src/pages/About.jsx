import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import StaticPage from '../components/StaticPage.jsx'
import { useLanguage } from '../lib/language.js'
import { setSeo } from '../lib/seo.js'
import { aboutCopy } from '../lib/aboutCopy.js'

export default function About() {
  const {lang,t} = useLanguage()
  const copy = aboutCopy[lang]
  const title = t('О нас')
  useEffect(() => {
    setSeo('/about', title + ' — Jetūna', copy.lead)
  }, [title,copy])

  return (
    <StaticPage title={title} lead={copy.lead} tagline={copy.tagline} lang={lang}>
      {copy.sections.map(([heading, body]) => (
        <section key={heading}>
          <h2 className="text-lg font-semibold text-ink-2 mb-2">{heading}</h2>
          <p className="text-muted-2">{body}</p>
        </section>
      ))}
      <Link to="/contacts" className="text-teal-deep font-medium underline">
        {t('Контакты')} ↗
      </Link>
    </StaticPage>
  )
}

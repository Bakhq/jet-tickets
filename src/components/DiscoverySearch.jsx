import {useLanguage} from '../lib/language.js'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { catalogUrl, CATEGORY_LABELS, DATE_OPTIONS } from '../lib/discovery.js'

export default function DiscoverySearch({ cities, categories }) {
  const {t}=useLanguage()
  const [expanded,toggle]=useState(false)
  const navigate = useNavigate()
  const [city,setCity] = useState('')
  const [category,setCategory] = useState('')
  const [date,setDate] = useState('')
  const [query,setQuery] = useState('')
  return (
    <form className={"discovery-search plus-search"+(expanded?" expanded":"")} role="search" onSubmit={(e) => { e.preventDefault(); navigate(catalogUrl({city,category,date,q:query.trim()})) }}>
      <label className="discovery-field discovery-query">
        <span>{t('Поиск')}</span>
        <input type="search" enterKeyHint="search" aria-label={t('Название мероприятия')} placeholder={t('Событие или артист')} value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <button type="button" className="plus-filter" aria-expanded={expanded} onClick={()=>toggle(!expanded)}>{t('Фильтры')} {[city,category,date].filter(Boolean).length||''} {expanded?'−':'+'}</button>
      <label className="discovery-field">
        <span>{t('Город')}</span>
        <select value={city} onChange={e=>setCity(e.target.value)} aria-label={t('Город')}><option value="">{t('Все города')}</option>{cities.map(c=><option key={c}>{c}</option>)}</select>
      </label>
      <label className="discovery-field">
        <span>{t('Категория')}</span>
        <select value={category} onChange={e=>setCategory(e.target.value)} aria-label={t('Категория')}><option value="">{t('Все события')}</option>{categories.map(c=><option key={c} value={c}>{t(CATEGORY_LABELS[c]||c)}</option>)}</select>
      </label>
      <label className="discovery-field">
        <span>{t('Когда')}</span>
        <select value={date} onChange={e=>setDate(e.target.value)} aria-label={t('Дата')}>{DATE_OPTIONS.map(([v,label])=><option key={v} value={v}>{t(label)}</option>)}</select>
      </label>
      <button className="primary-action discovery-submit" type="submit"><span>{t('Найти события')}</span><span aria-hidden="true">↗</span></button>
    </form>
  )
}

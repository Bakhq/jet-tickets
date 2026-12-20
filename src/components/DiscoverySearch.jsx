import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { catalogUrl, CATEGORY_LABELS, DATE_OPTIONS } from '../lib/discovery.js'

export default function DiscoverySearch({ cities, categories }) {
  const navigate = useNavigate()
  const [city,setCity] = useState('')
  const [category,setCategory] = useState('')
  const [date,setDate] = useState('')
  const [query,setQuery] = useState('')
  return (
    <form className="discovery-search" role="search" onSubmit={(e) => { e.preventDefault(); navigate(catalogUrl({city,category,date,q:query.trim()})) }}>
      <label className="discovery-field discovery-query">
        <span>Поиск</span>
        <input aria-label="Название мероприятия" placeholder="Что хотите посетить?" value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <label className="discovery-field">
        <span>Город</span>
        <select value={city} onChange={e=>setCity(e.target.value)} aria-label="Город"><option value="">Все города</option>{cities.map(c=><option key={c}>{c}</option>)}</select>
      </label>
      <label className="discovery-field">
        <span>Категория</span>
        <select value={category} onChange={e=>setCategory(e.target.value)} aria-label="Категория"><option value="">Все события</option>{categories.map(c=><option key={c} value={c}>{CATEGORY_LABELS[c]||c}</option>)}</select>
      </label>
      <label className="discovery-field">
        <span>Когда</span>
        <select value={date} onChange={e=>setDate(e.target.value)} aria-label="Дата">{DATE_OPTIONS.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select>
      </label>
      <button className="primary-action discovery-submit" type="submit"><span>Найти события</span><span aria-hidden="true">↗</span></button>
    </form>
  )
}

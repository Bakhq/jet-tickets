// Browse settings for the first market: Pamiri diaspora in Russia.
export const INITIAL_CITIES = ['Москва', 'Санкт-Петербург']
export const CATEGORIES = ['Концерт', 'Культурный вечер', 'Фестиваль', 'Спорт', 'Семейное событие', 'Встреча сообщества', 'Театр', 'Стендап', 'Детям']
export const CATEGORY_LABELS = {
  Концерт: 'Концерты', 'Культурный вечер': 'Культурные вечера', Фестиваль: 'Фестивали', Спорт: 'Спорт',
  'Семейное событие': 'Семейные события', 'Встреча сообщества': 'Встречи сообщества', Театр: 'Театр', Стендап: 'Стендап', Детям: 'Детям',
}
export const DATE_OPTIONS = [['','Любая дата'], ['today','Сегодня'], ['weekend','Эти выходные'], ['month','Этот месяц']]
export function dateKey(d = new Date()) {
  const values = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(d)
  const part = (k) => values.find(p => p.type === k).value
  return [part('year'), part('month'), part('day')].join('-')
}
export function localDateOffset(days) {
  const d = new Date(dateKey() + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0,10)
}
export function matchesDate(rawDate, date) {
  if (!date) return true
  const today = dateKey()
  if (!rawDate || rawDate < today) return false
  if (date === 'today') return rawDate === today
  if (date === 'month') return rawDate.slice(0,7) === today.slice(0,7)
  if (date === 'weekend') {
    const day = new Date(today + 'T12:00:00Z').getUTCDay()
    const offset = (6-day+7)%7
    return rawDate >= (day === 0 ? today : localDateOffset(offset)) && rawDate <= localDateOffset(day === 0 ? 0 : offset+1)
  }
  return true
}
export function catalogUrl(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([,v]) => v))
  return '/catalog' + (query.size ? '?' + query.toString() : '')
}

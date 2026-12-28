// Browse settings for the first market: cities in Russia.
export const INITIAL_CITIES = ['Москва', 'Санкт-Петербург']
export const CATEGORIES = ['Концерт', 'Культурный вечер', 'Фестиваль', 'Спорт', 'Семейное событие', 'Встреча сообщества', 'Театр', 'Стендап', 'Детям']
export const CATEGORY_LABELS = {
  Концерт: 'Концерты', 'Культурный вечер': 'Культурные вечера', Фестиваль: 'Фестивали', Спорт: 'Спорт',
  'Семейное событие': 'Семейные события', 'Встреча сообщества': 'Встречи сообщества', Театр: 'Театр', Стендап: 'Стендап', Детям: 'Детям',
}
export const DATE_OPTIONS = [['','Любая дата'], ['today','Сегодня'], ['weekend','Эти выходные'], ['month','Этот месяц']]
const moscowDay = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit' })
export function dateKey(d = new Date()) {
  const values = moscowDay.formatToParts(d)
  const part = k => values.find(p => p.type === k).value
  return [part('year'), part('month'), part('day')].join('-')
}
export function localDateOffset(days, today=dateKey()) {
  const d = new Date(today + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0,10)
}
// Compute the date boundaries once per filter, including on Sunday in Moscow.
export function dateFilter(date,today=dateKey()) {
  if(!date)return ()=>true
  let start=today,end=null
  if(/^\d{4}-\d{2}-\d{2}$/.test(date))return value=>value===date&&date>=today
  if(date==='today')end=today
  if(date==='month')return value=>!!value&&value>=today&&value.slice(0,7)===today.slice(0,7)
  if(date==='weekend'){
    const day=new Date(today+'T12:00:00Z').getUTCDay()
    start=day===0?today:localDateOffset(6-day,today)
    end=day===0?today:localDateOffset(1,start)
  }
  return value=>!!value&&value>=start&&(!end||value<=end)
}
export function matchesDate(rawDate,date) {
  return !date||dateFilter(date)(rawDate)
}
export function catalogUrl(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([,v]) => v))
  return '/catalog' + (query.size ? '?' + query.toString() : '')
}

export const CITY_PAGES = [
  { path:'/catalog/moscow', city:'Москва', title:'Афиша Москвы', description:'Концерты, культурные вечера и встречи в Москве.' },
  { path:'/catalog/saint-petersburg', city:'Санкт-Петербург', title:'Афиша Санкт-Петербурга', description:'Концерты, культурные вечера и встречи в Санкт-Петербурге.' },
]

const letters = Object.fromEntries([... 'абвгдеёжзийклмнопрстуфхцчшщъыьэюяғӣқӯҳҷ'].map((c,i) =>
  [c,'a b v g d e e zh z i y k l m n o p r s t u f kh ts ch sh shch _ y _ e yu ya gh i q u h j'.split(' ')[i]]))
function normalize(value) {
  return String(value).toLowerCase().replace(/[а-яёғӣқӯҳҷ]/gu,c=>letters[c])
    .replace(/_/g,'').replace(/kh/g,'h').replace(/q/g,'k').replace(/[^a-z0-9]+/g,' ').trim()
}

export function searchFor(query) {
  const tokens=normalize(query).split(' ').filter(Boolean)
  return (...fields)=>{
    if(!tokens.length)return !query.trim()
    const text=normalize(fields.filter(Boolean).join(' '))
    return tokens.every(word=>text.includes(word))
  }
}

export function artistIndex(artists,links) {
  const names=new Map(artists.filter(a=>a.published).map(a=>[a.slug,a.display_name+' '+a.slug]))
  const index=new Map()
  for(const {artist_slug:slug,event_id:id} of links){
    if(names.has(slug))index.set(id,[...(index.get(id)||[]),names.get(slug)])
  }
  return index
}

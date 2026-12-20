import hero from '../assets/editorial/hero.webp'
import culture from '../assets/editorial/culture.webp'
import sports from '../assets/editorial/sports.webp'
import music from '../assets/editorial/music.webp'
export { hero, culture, sports, music }

export const EDITORIAL_CATEGORIES = [
  { title: 'Музыка и концерты', category: 'Концерт', image: music },
  { title: 'Культурные вечера', category: 'Культурный вечер', image: culture },
  { title: 'Спорт и турниры', category: 'Спорт', image: sports },
]

export function categoryImage(category) {
  if (category === 'Спорт') return sports
  if (['Концерт','Фестиваль','Электро'].includes(category)) return music
  return culture
}

// Keep stored editorial content intact. The ticket panel owns prices and sale status.
export function publicNotes(notes) {
  return (notes || []).filter(note =>
    !/^\s*(?:[—–-]\s*)?(?:(?:стоимость|цена) билета\s*[:—–-]?\s*(?:от\s*)?[\d\s.,]+(?:₽|руб\.?|рублей)|продажа билетов пока не открыта)\s*\.?\s*$/iu.test(note)
  )
}

export function publicTitle(title) {
  return title?.replace(/^Бахром Кодир — Квартирник - 2027$/, 'Бахром Кодир — «Квартирник» (2027)')
}

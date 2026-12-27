import assert from 'node:assert/strict'
import {eventDate, tajikLabel} from './src/lib/language.js'
import {CATEGORIES, CATEGORY_LABELS, searchFor} from './src/lib/discovery.js'

const event = {rawDate:'2027-05-02', date:'2 мая 2027 г.'}
assert.equal(eventDate(event,'ru'),event.date)
assert.equal(eventDate(event,'tg'),'2 майи 2027')
assert.equal(eventDate({date:'—'},'tg'),'—')
for (const category of CATEGORIES) {
  const fields = [category, CATEGORY_LABELS[category], tajikLabel(category), tajikLabel(CATEGORY_LABELS[category])]
  for (const term of fields) assert.ok(searchFor(term)(...fields))
}
assert.equal(tajikLabel('Концерт'),'Консерт')
assert.equal(tajikLabel('constructor'),'constructor')
console.log('PASS RU/TG catalog labels and dates')

import assert from 'node:assert/strict'
import {customSeries,series} from './src/lib/planning.mjs'
import {sessions,venues,placeKey,placeUrl,timing} from './src/lib/lineup.js'

const base={slug:'evt-demo1234',event_date:'2027-01-02',event_time:'14:00',publish_at:'2026-12-30T12:00:00+03:00',tier_plan:[{start:'2027-01-01T10:00',end:'2027-01-02T12:00'}]}
const rows=customSeries(base,3,['2027-01-02T18:00','2027-01-07T17:00'])
assert.equal(rows[1].event_time,'18:00')
assert.equal(rows[2].tier_plan[0].end,'2027-01-07T12:00')
assert.equal(rows[2].publish_at,'2027-01-04T12:00:00+03:00')
assert.equal(new Set(rows.map(r=>r.slug)).size,3)
assert.equal(series(base,2,7)[1].event_date,'2027-01-09')
for(const x of ['2027-01-02T14:00','2027-01-02T13:59','2027-02-29T11:00','',undefined])assert.throws(()=>customSeries(base,2,[x]))
const events=rows.map(r=>({id:r.slug,rawDate:r.event_date,time:r.event_time,organizerId:'a',title:'Вечер',status:'active',venue:'Зал А',city:'Москва',address:'ул. Мира, 1'}))
const e=events[0]
const mixed=[...events.slice().reverse(),{...e,id:'evt-else'},{...e,status:'draft'},{...e,organizerId:'b'},{...e,title:'Другое'}]
assert.deepEqual(sessions(e,mixed,'2027-01-01'),events)
assert.deepEqual(sessions(e,mixed,'2027-01-03'),[events[2]])
assert.equal(venues([...events,{...e,venue:'зал   а '},{...e,address:'ул. Мира, 2'},{...e,city:'Казань'},{...e,venue:'Онлайн'},{...e,status:'draft'}]).length,3)
assert.equal(venues(mixed)[0].events.length,mixed.length-1)
assert.equal(new URL(placeUrl(e),'https://jetona.ru').searchParams.get('place'),placeKey(e))
assert.deepEqual(timing({...e,notes:['Начало в 14:00, окончание в 16:30.']}),{end:'16:30',minutes:150})
assert.equal(timing({...e,notes:['Начало в 12:00, окончание в 16:30.']}),null)
assert.equal(timing(e),null)

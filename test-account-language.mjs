import assert from 'node:assert/strict'
import {tajikLabel, tajikMonth, eventDate} from './src/lib/language.js'
import {authMessage, neutralEmailNotice} from './src/lib/authMessages.js'

for (const code of ['invalid_credentials', 'email_not_confirmed', 'same_password',
  'weak_password', 'over_email_send_rate_limit', 'over_request_rate_limit', 'unknown']) {
  const message = authMessage({code})
  assert.notEqual(tajikLabel(message), message)
}
for (const message of [neutralEmailNotice, authMessage({},'reset'), 'Профиль',
  'Культурный календарь', 'Регистрация', 'Мои билеты', 'Подписаться на артиста']) {
  assert.notEqual(tajikLabel(message), message)
}
assert.equal(tajikMonth('2027-05'), 'май 2027')
assert.equal(eventDate({rawDate:'2027-05-02'}, 'tg'), '2 майи 2027')
assert.equal(tajikLabel('Бахром Кодир'), 'Бахром Кодир')
console.log('PASS account, auth, calendar and artist translations')

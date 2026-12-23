import http from 'node:http'
import {spawn} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const rows={events:[{id:'one',slug:'seo-test',title:'Тест $& <афиша>',description:'</script> концерт',event_date:'2027-05-02',event_time:'18:00:00',city:'Москва',venue:'Зал',cover_image_url:'/images/bakhrom-kodir-2027.webp'},{id:'bad',slug:'../../evil',title:'bad'}],artists:[{slug:'test-artist',display_name:'Артист',description:'Описание'}],artist_events:[{artist_slug:'test-artist',event_id:'one'}]}
const server=http.createServer((req,res)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(rows[new URL(req.url,'http://localhost').pathname.split('/').pop()]||[]))})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
try{
 const code=await new Promise(r=>spawn(process.execPath,['scripts/prerender-events.mjs'],{stdio:'inherit',env:{...process.env,VITE_SUPABASE_URL:'http://127.0.0.1:'+server.address().port,VITE_SUPABASE_ANON_KEY:'test'}}).on('exit',r));assert.equal(code,0)
 const html=await readFile('dist/events/seo-test/index.html','utf8'),artist=await readFile('dist/artists/test-artist/index.html','utf8'),sitemap=await readFile('dist/sitemap.xml','utf8')
 assert.match(html,/Тест \$&amp; &lt;афиша&gt;/);assert.match(html,/https:\/\/jetona.ru\/images\/bakhrom-kodir-2027.webp/);assert.match(html,/2027-05-02T18:00:00\+03:00/);assert.match(html,/\\u003c\/script>/);assert.ok(!html.includes('"offers"'))
 assert.match(artist,/<title>Артист — Jetūna<\/title>/);assert.match(sitemap,/https:\/\/jetona.ru\/artists\/test-artist\//);assert.ok(!sitemap.includes('evil'))
 const lite=await readFile('dist/lite/index.html','utf8')
 assert.ok(lite.includes('Тест $&amp; &lt;афиша&gt;')&&!lite.includes('<script')&&!lite.includes('evil'))
 const schedule=JSON.parse(await readFile('dist/public-schedule.json','utf8'))
 assert.deepEqual(schedule.events.map(e=>e.slug),['seo-test'])
 assert.ok(schedule.events.every(e=>Object.keys(e).every(k=>['slug','title','city','venue','address','category','day','time','image'].includes(k))))
 const city=await readFile('dist/catalog/moscow/index.html','utf8')
 assert.ok(sitemap.includes('https://jetona.ru/catalog/moscow/'))
 assert.ok(city.includes('Афиша Москвы')&&city.includes('https://jetona.ru/images/bakhrom-kodir-2027.webp'))
 assert.ok(artist.includes('2027-05-02 · Москва'))
 console.log('PASS metadata escaping, absolute image, Event schema, artist page, sitemap and unsafe slug rejected')
}finally{server.close()}

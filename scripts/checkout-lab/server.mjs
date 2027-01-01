import http from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {existsSync,readFileSync as read} from 'node:fs'
import {apply,expire,fresh} from './model.mjs'
const file=p=>read(new URL(p,import.meta.url),'utf8')
const model=file('model.mjs').replaceAll('export ','')
const qr=file('../../src/vendor/qrcode.mjs').split('export default')[0].replace('export const qrcode','const qrcode')
const image=new URL("../../public/images/bakhrom-kodir-2027.jpg",import.meta.url)
const poster=existsSync(image)?read(image).toString("base64"):""
const licenses=file("../../src/vendor/qrcode.LICENSE.txt")+"\n"+file("../../node_modules/jspdf/LICENSE")
const pdf=file('../../node_modules/jspdf/dist/jspdf.umd.min.js').split('//# sourceMappingURL')[0]
export function page(local=false){
 return file('index.html').replace("<title>",()=>"<!--"+licenses.replaceAll("--","—")+"-->\n<title>").replace('POSTER',poster).replace('/*PDF*/',()=>pdf.replace(/<\/script/gi,'<\\/script')).replace('/*QR*/',()=>qr).replace('/*MODEL*/',()=>model).replace('LOCAL_MODE',String(local))
}
if(process.argv.includes('--offline'))process.stdout.write(page(true))
else if(process.argv[1]?.endsWith('/server.mjs')){
 const db=new DatabaseSync(process.env.JETUNA_LAB_MEMORY==='1'?':memory:':'jetuna-lab.sqlite')
 db.exec('CREATE TABLE IF NOT EXISTS lab(id INTEGER PRIMARY KEY, data TEXT NOT NULL)')
 db.prepare('INSERT OR IGNORE INTO lab VALUES (1,?)').run(JSON.stringify(fresh()))
 const html=page(),host='127.0.0.1:4179'
 http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  if(req.headers.host!==host)return res.writeHead(403).end()
  if(req.method==='GET'&&req.url==='/')return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(html)
  if(req.url!=='/lab'||req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
  let body=''
  try{
   for await(const part of req){body+=part;if(body.length>2048)throw Error()}
   const a=JSON.parse(body)
   db.exec('BEGIN IMMEDIATE')
   const state=JSON.parse(db.prepare('SELECT data FROM lab WHERE id=1').get().data)
   expire(state,Date.now())
   if(a.type!=='view')apply(state,a)
   db.prepare('UPDATE lab SET data=? WHERE id=1').run(JSON.stringify(state))
   db.exec('COMMIT')
   res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(state))
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');res.writeHead(400).end(e.message||'Ошибка')}
 }).listen(4179,'127.0.0.1',()=>console.log('http://127.0.0.1:4179'))
}

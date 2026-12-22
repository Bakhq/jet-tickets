import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { assertDist, isPublicPath } from './scripts/validate-dist.mjs'

for(const name of ['index.html','events/bakhrom-kodir-2027/index.html','assets/font-B7k.woff2','images/bakhrom-kodir-2027.webp','fonts/PT-Sans-OFL.txt','pwa/icon-192.png','CNAME','robots.txt']) assert.ok(isPublicPath(name),name)
for(const name of ['qr-payment.jpg','images/Payment-QR.jpg','assets/qr_payment.png','.env','assets/.env','assets/code.js.map','backup.zip','assets/source.sql','assets/private.pem','assets/file.json','foo/../index.html']) assert.equal(isPublicPath(name),false,name)
const root=await mkdtemp(path.join(tmpdir(),'jetuna-artifact-'))
try {
 await writeFile(path.join(root,'index.html'),'<html></html>')
 await mkdir(path.join(root,'assets'))
 assert.equal(await assertDist(root),1)
 await writeFile(path.join(root,'assets','old.js'),'const img="/qr-payment.jpg"')
 await assert.rejects(assertDist(root),/Retired payment asset/)
 await rm(path.join(root,'assets','old.js'))
 await writeFile(path.join(root,'assets','backup.zip'),'synthetic')
 await assert.rejects(assertDist(root),/Unexpected file/)
 await rm(path.join(root,'assets','backup.zip'))
 await symlink(path.join(root,'index.html'),path.join(root,'assets','copied.js'))
 await assert.rejects(assertDist(root),/symlink/)
} finally { await rm(root,{recursive:true,force:true}) }
console.log('PASS public artifact allowlist rejects payment assets, archive, secret-file names and symlinks')

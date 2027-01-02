import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const allowedRoot = new Set(['public-schedule.json','CNAME','robots.txt','sitemap.xml','manifest.webmanifest','favicon.svg','icons.svg','404.html','offline.html','offline.js','spa-redirect.js','spa-restore.js','sw.js'])
const assetExtensions = new Set(['.js','.css','.woff2','.woff','.ttf','.otf','.webp','.avif','.png','.jpg','.jpeg','.svg','.gif','.ico'])
export function isPublicPath(relative) {
  const segments = relative.split('/')
  if(segments.some(s=>!s||s.startsWith('.')||! /^[A-Za-z0-9._-]+$/.test(s))) return false
  if(segments.some(s=>/qr[-_]?payment|payment[-_]?qr/i.test(s))) return false
  if(segments.length===1 && allowedRoot.has(relative)) return true
  if(segments.at(-1)==='index.html' && segments.slice(0,-1).every(s=>/^[A-Za-z0-9_-]+$/.test(s))) return true
  if(segments[0]==='fonts' && ['fonts/PT-Sans-OFL.txt','fonts/moniqa/OFL.txt'].includes(relative)) return true
  if(!['assets','images','fonts','pwa'].includes(segments[0])||segments.length<2) return false
  return assetExtensions.has(path.extname(relative).toLowerCase())
}
export async function assertDist(root) {
  let count=0
  async function walk(dir, base='') {
    for(const entry of await readdir(dir,{withFileTypes:true})){
      const relative=base+entry.name
      if(entry.isSymbolicLink()) throw Error('Unexpected symlink in public artifact')
      if(entry.isDirectory()) {
        if(entry.name.startsWith('.')) throw Error('Unexpected hidden directory in public artifact')
        await walk(path.join(dir,entry.name),relative+'/')
      } else {
        if(!entry.isFile()||!isPublicPath(relative)) throw Error('Unexpected file in public artifact: '+relative)
        if(/\.(?:html|js|css)$/i.test(relative)){
          const content=await readFile(path.join(dir,entry.name),'utf8')
          if(/(?:qr-payment\.jpg|payment-qr\.jpg)/i.test(content)) throw Error('Retired payment asset reference: '+relative)
        }
        count++
      }
    }
  }
  await walk(root)
  if(!count) throw Error('Empty public artifact')
  return count
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const count=await assertDist(process.argv[2]||'dist')
  console.log('Validated '+count+' public files; no legacy payment asset or unexpected file types')
}


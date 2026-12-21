import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import jsQR from 'jsqr'
import {ticketQrMatrix,ticketQrDataUrl} from './src/lib/ticketQr.js'
for (const id of ['12345678-1234-4abc-8def-123456789abc','00000000-0000-4000-8000-000000000000','ABCDEFAB-CDEF-4ABC-8DEF-ABCDEFABCDEF']) {
  const matrix=ticketQrMatrix(id), scale=8, margin=4
  const width=(matrix.length+margin*2)*scale
  const pixels=new Uint8ClampedArray(width*width*4).fill(255)
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
    if(matrix[Math.floor(y/scale)-margin]?.[Math.floor(x/scale)-margin]){
      const i=(y*width+x)*4
      pixels[i]=pixels[i+1]=pixels[i+2]=0
    }
  }
  assert.equal(jsQR(pixels,width,width)?.data,id)
  assert.match(ticketQrDataUrl(id),/^data:image\/gif;base64,/)
}
for(const invalid of [null,undefined,'','not-a-ticket','https://example.invalid/']){
  assert.equal(ticketQrMatrix(invalid),null)
  assert.equal(ticketQrDataUrl(invalid),null)
}
for(const path of ['src/pages/Account.jsx','src/pages/OrderConfirmation.jsx','src/lib/ticketPdf.js']){
  assert.doesNotMatch(await readFile(path,'utf8'),/api\.qrserver\.com/)
}
console.log('PASS local QR roundtrip, invalid identifiers, no external QR requests')

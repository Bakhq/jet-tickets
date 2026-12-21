import qrcode from '../vendor/qrcode.mjs'

// Only actual ticket UUIDs are valid for the existing scanner protocol.
// No fetch, external image endpoint, or network fallback.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function encode(value) {
  if (typeof value !== 'string' || !UUID.test(value)) return null
  const qr = qrcode(0, 'M')
  qr.addData(value, 'Byte')
  qr.make()
  return qr
}
export function ticketQrMatrix(value) {
  const qr = encode(value)
  if (!qr) return null
  const n = qr.getModuleCount()
  return Array.from({length:n}, (_,y) => Array.from({length:n}, (_,x) => qr.isDark(y,x)))
}
export function ticketQrDataUrl(value) {
  const qr = encode(value)
  return qr ? qr.createDataURL(6, 24) : null
}
export function ticketQrPng(value) {
  const matrix = ticketQrMatrix(value)
  if (!matrix) return null
  const cell = 8, quiet = 4, size = (matrix.length + quiet*2)*cell
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0,0,size,size)
  ctx.fillStyle = '#000'
  matrix.forEach((row,y) => row.forEach((dark,x) => {
    if (dark) ctx.fillRect((x+quiet)*cell,(y+quiet)*cell,cell,cell)
  }))
  return canvas.toDataURL('image/png')
}

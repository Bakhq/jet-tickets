// Restore only same-origin SPA routes before React mounts.
(function (l) {
  if (l.search[1] !== '/') return
  const decoded = l.search.slice(1).split('&').map(s => s.replace(/~and~/g, '&')).join('?')
  if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.includes(String.fromCharCode(92))) return
  const target = new URL(l.pathname.slice(0, -1) + decoded + l.hash, l.origin)
  if (target.origin !== l.origin) return
  window.history.replaceState(null, null, target.pathname + target.search + target.hash)
})(window.location)

// Keep auth callbacks and private routes untouched on older Apple devices.
;(function (l) {
  if (!/iPad; CPU OS 12_/.test(navigator.userAgent) || l.hash || l.search === '?full=1') return
  if (/^\/(?:catalog(?:\/[^/]*)?|events\/[^/]+)?\/?$/.test(l.pathname)) {
    l.replace('/lite/')
  }
})(window.location)

// Keep a recovery path independent of React, including when a lazy import fails.
;(function () {
  let timer
  function check() {
    const root = document.getElementById('root')
    if (!root || root.textContent.trim() || root.querySelector('img,svg,video,canvas,input,button')) return
    const box = document.createElement('main')
    box.setAttribute('role', 'alert')
    box.style.cssText = 'padding:48px 20px;text-align:center;background:#faf6ed;color:#153f38;font:18px/1.5 system-ui,sans-serif;overflow-wrap:anywhere'
    const title = document.createElement('strong')
    title.textContent = 'Jetūna'
    const note = document.createElement('p')
    note.textContent = 'Не удалось загрузить страницу. Попробуйте ещё раз или откройте лёгкую афишу.'
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = 'Повторить загрузку'
    retry.style.cssText = 'font:inherit;background:#105950;color:white;border:0;border-radius:12px;padding:12px 18px'
    retry.addEventListener('click', () => location.reload())
    const lite = document.createElement('a')
    lite.href = '/lite/'
    lite.textContent = 'Открыть лёгкую афишу'
    lite.style.cssText = 'display:block;margin-top:20px;color:#105950;text-decoration:underline'
    box.append(title, note, retry, lite)
    root.appendChild(box)
  }
  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(check, 350)
  }
  window.addEventListener('error', schedule)
  window.addEventListener('unhandledrejection', schedule)
  window.addEventListener('vite:preloadError', schedule)
  document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('root')
    if (!root) return
    new MutationObserver(() => {
      if (!root.firstChild) schedule()
    }).observe(root, {childList:true})
    schedule()
  })
})()

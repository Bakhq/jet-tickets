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

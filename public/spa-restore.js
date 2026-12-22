// Restore only same-origin SPA routes before React mounts.
(function (l) {
  if (l.search[1] !== '/') return
  const decoded = l.search.slice(1).split('&').map(s => s.replace(/~and~/g, '&')).join('?')
  if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.includes(String.fromCharCode(92))) return
  const target = new URL(l.pathname.slice(0, -1) + decoded + l.hash, l.origin)
  if (target.origin !== l.origin) return
  window.history.replaceState(null, null, target.pathname + target.search + target.hash)
})(window.location)

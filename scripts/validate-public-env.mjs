// Fail before Vite embeds public configuration in the browser bundle.
import {pathToFileURL} from 'node:url'
export function assertPublicEnv(env) {
  let url
  try { url = new URL(env.VITE_SUPABASE_URL) } catch { throw Error('Invalid public Supabase URL') }
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) || url.username || url.password || url.port || url.search || url.hash || url.pathname !== '/') throw Error('Expected HTTPS Supabase project origin')
  const key = env.VITE_SUPABASE_ANON_KEY
  if (typeof key !== 'string') throw Error('Public API key missing')
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return
  const parts = key.split('.')
  if (parts.length === 3 && parts.every(p => /^[A-Za-z0-9_-]+$/.test(p))) {
    try {
      if (JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'anon') return
    } catch { /* fail closed; never log the key */ }
  }
  throw Error('Deployment requires a publishable or legacy anon API key, not a privileged key')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assertPublicEnv(process.env)
  console.log('Public build configuration validated')
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from './Header.jsx'
import { Footer } from './Footer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { supabase } from '../lib/supabaseClient.js'
import { inspectAdminMfa } from '../lib/adminMfa.js'

export default function AdminMfaGate({ session, children }) {
  const { signOut } = useAuth()
  const token = session?.access_token
  const [checked, setChecked] = useState(null)
  const [retry, setRetry] = useState(0)
  const [enrollment, setEnrollment] = useState(null)
  const [selected, setSelected] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    inspectAdminMfa(supabase.auth, token)
      .then(result => { if (active) setChecked({token, ...result}) })
      .catch(() => { if (active) setChecked({token, mode:'error'}) })
    return () => { active = false }
  }, [token, retry])
  const state = checked?.token === token ? checked : null
  const mode = state?.mode || 'loading'
  const reload = () => { setChecked(null); setRetry(n => n + 1) }

  async function beginEnrollment() {
    if (busy || mode !== 'enroll') return
    setBusy(true); setError(''); setCode('')
    try {
      // Only remove unverified, previously abandoned TOTP setup records.
      // Verified factors are never removed by this screen.
      const fresh = await inspectAdminMfa(supabase.auth, token)
      if (fresh.mode !== 'enroll') { reload(); return }
      for (const f of fresh.unfinished) {
        const {error: removeError} = await supabase.auth.mfa.unenroll({factorId:f.id})
        if (removeError) throw removeError
      }
      const {data, error: enrollError} = await supabase.auth.mfa.enroll({
        factorType:'totp', friendlyName:'Jetuna Admin', issuer:'Jetūna'
      })
      if (enrollError || !data?.id || !data?.totp?.secret) throw new Error('Enrollment unavailable')
      setEnrollment({id:data.id, secret:data.totp.secret, qr:data.totp.qr_code || ''})
    } catch { setError('Не удалось начать настройку. Проверьте соединение и настройки MFA, затем повторите.') }
    finally { setBusy(false) }
  }
  async function verify(e) {
    e.preventDefault()
    if (busy || !/^\d{6}$/.test(code)) return
    const factorId = enrollment?.id || (state?.verified || []).find(f => f.id === selected)?.id || state?.verified?.[0]?.id
    if (!factorId) return
    setBusy(true); setError('')
    try {
      const {error: verifyError} = await supabase.auth.mfa.challengeAndVerify({factorId, code})
      if (verifyError) throw verifyError
      // Supabase upgrades the session and emits MFA_CHALLENGE_VERIFIED.
      // Reinspect rather than trusting a successful network response alone.
      setEnrollment(null); setCode(''); setSelected(''); reload()
    } catch { setError('Код не принят. Проверьте время на телефоне и введите новый код из приложения.'); setCode('') }
    finally { setBusy(false) }
  }
  async function cancelEnrollment() {
    if (busy || !enrollment?.id) return
    setBusy(true); setError('')
    try {
      const {data, error: listError} = await supabase.auth.mfa.listFactors()
      if (listError || !data) throw new Error('Factor state unavailable')
      const current = data.all.find(f=>f.id===enrollment.id)
      if (current?.status === 'unverified' && current.factor_type === 'totp') {
        const {error: removeError} = await supabase.auth.mfa.unenroll({factorId:enrollment.id})
        if (removeError) throw removeError
      }
      setEnrollment(null); setCode(''); reload()
    } catch { setError('Не удалось отменить незавершённую настройку. Повторите попытку.') }
    finally { setBusy(false) }
  }

  if (state?.mode === 'ready') return children
  const challenge = mode === 'challenge' || (mode === 'enroll' && !!enrollment)
  return <div className="min-h-screen flex flex-col bg-cream">
    <Header/>
    <main className="flex-1 w-full max-w-[540px] mx-auto px-5 py-12 sm:py-20">
      <section className="bg-white border border-border rounded-2xl p-6 sm:p-9" aria-labelledby="admin-mfa-title">
        <p className="text-xs font-semibold tracking-widest uppercase text-teal-deep mb-3">Jetūna · Защита администратора</p>
        <h1 id="admin-mfa-title" className="text-2xl sm:text-3xl font-semibold text-ink-2 mb-4">Двухфакторная аутентификация</h1>
        {mode === 'loading' && <p role="status" className="text-muted">Проверяем защищённость сеанса…</p>}
        {mode === 'error' && <><p role="alert" className="text-muted mb-5">Не удалось проверить второй фактор. Доступ к админпанели закрыт.</p><button className="bg-teal text-ink font-semibold rounded-xl px-5 py-3" onClick={reload}>Повторить проверку</button></>}
        {mode === 'enroll' && !enrollment && <><p className="text-muted leading-relaxed mb-5">Подключите приложение-аутентификатор на телефоне. Для каждой новой сессии администратора понадобится одноразовый шестизначный код.</p>
          <button type="button" className="w-full bg-teal text-ink font-semibold rounded-xl px-5 py-3 disabled:opacity-60" disabled={busy} onClick={beginEnrollment}>{busy?'Настраиваем…':'Подключить аутентификатор'}</button></>}
        {mode === 'enroll' && enrollment && <div className="mb-5">
          <p className="text-muted mb-3">Отсканируйте QR-код приложением-аутентификатором. Не передавайте код настройки другим людям.</p>
          {enrollment.qr.startsWith('data:image/svg+xml;') && <img className="w-48 h-48 mx-auto bg-white p-2 rounded-md" src={enrollment.qr} alt="QR-код настройки второго фактора"/>}
          <details className="text-sm break-all mt-3"><summary className="cursor-pointer font-semibold">Ввести ключ вручную</summary><code className="block p-3 mt-2 bg-cream rounded-lg select-all">{enrollment.secret}</code></details>
        </div>}
        {challenge && <form onSubmit={verify} className="space-y-4">
          {mode === 'challenge' && <p className="text-muted">Введите текущий код из вашего приложения-аутентификатора.</p>}
          {mode === 'challenge' && state.verified.length > 1 && <label className="block text-sm">Аутентификатор<select className="mt-1 w-full border border-border rounded-xl p-3" value={selected || state.verified[0].id} onChange={e=>setSelected(e.target.value)}>{state.verified.map((f,i)=><option key={f.id} value={f.id}>{f.friendly_name || ('Аутентификатор '+(i+1))}</option>)}</select></label>}
          <label className="block font-semibold text-sm">Одноразовый код<input className="block w-full mt-2 border border-border rounded-xl px-4 py-3 font-semibold text-center tracking-[0.3em]" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} required/></label>
          <button type="submit" className="w-full bg-teal text-ink font-semibold rounded-xl px-5 py-3 disabled:opacity-60" disabled={busy || code.length !== 6}>{busy?'Проверяем…':'Подтвердить код'}</button>
          {enrollment && <button type="button" onClick={cancelEnrollment} disabled={busy} className="text-sm underline text-muted">Отменить настройку</button>}
        </form>}
        {error && <p role="alert" className="text-sm text-red-700 mt-4">{error}</p>}
        <div className="border-t border-border mt-6 pt-4 flex flex-wrap gap-4 text-sm">
          <Link to="/" className="text-muted underline">На главную</Link>
          <button type="button" className="text-muted underline" onClick={async()=>{try{await signOut()}catch{setError('Не удалось выйти. Повторите попытку.')}}}>Выйти</button>
        </div>
      </section>
    </main>
    <Footer/>
  </div>
}

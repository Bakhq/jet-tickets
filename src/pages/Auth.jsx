import { useLanguage } from '../lib/language.js'
import { useEffect,useState } from 'react'
import { Link,useLocation, useNavigate } from 'react-router-dom'
import SimpleHeader from '../components/SimpleHeader.jsx'
import {MIN_NEW_PASSWORD,authMessage,neutralEmailNotice} from '../lib/authMessages.js'
import { useAuth } from '../context/AuthContext.jsx'

const SOCIALS = ['Google']

export default function Auth() {
  const {t} = useLanguage()

  const location = useLocation()
  const organizerSignup = location.state?.organizerSignup === true
  const [tab, setTab] = useState(organizerSignup ? 'register' : 'login')
  const [role, setRole] = useState(organizerSignup ? 'organizer' : 'buyer')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [forgotMode, setForgotMode] = useState(false)
  const [resendMode,setResendMode]=useState(false)
  const [knownEmail,setKnownEmail]=useState('')
  const [forgotSent, setForgotSent] = useState(false)
  const [forgotSubmitting, setForgotSubmitting] = useState(false)
  const navigate = useNavigate()

  const { signIn, signUp, signInWithGoogle, sendPasswordReset,resendConfirmation,session,loading } = useAuth()

  const redirectTo = location.state?.from?.pathname ? location.state.from.pathname + (location.state.from.search || '') : '/account'

  useEffect(()=>{if(!loading&&session&&!session.user?.is_anonymous)navigate(redirectTo,{replace:true})},[loading,session,redirectTo,navigate])

  const openForgot = (resend=false) => {
    setError('')
    setInfo('')
    setForgotSent(false)
    setResendMode(resend===true)
    setForgotMode(true)
  }

  const closeForgot = () => {
    setError('')
    setForgotMode(false)
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    const form = new FormData(e.target)
    const email = form.get('email')?.toString().trim()
    const password = form.get('password')?.toString()

    setKnownEmail(email)
    setSubmitting(true)
    try {
      await signIn({ email, password })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(authMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleForgotSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const form = new FormData(e.target)
    const email = form.get('email')?.toString().trim()
    if (!email) {
      setError('Введите email.')
      return
    }

    setForgotSubmitting(true)
    try {
      if(resendMode)await resendConfirmation(email);else await sendPasswordReset(email)
      setForgotSent(true)
    } catch (err) {
      setError(authMessage(err))
    } finally {
      setForgotSubmitting(false)
    }
  }

  // Google is wired to real Supabase OAuth; Яндекс ID/VK ID aren't
  // registered as providers yet (Supabase has no built-in provider for
  // either — they'd need a custom OAuth2 provider setup), so they still
  // just show the placeholder message.
  const handleSocialClick = async (s) => {
    setError('')
    if (s !== 'Google') {
      setInfo(`Вход через ${s} скоро будет доступен.`)
      return
    }
    setInfo('')
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(authMessage(err))
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')
    const form = new FormData(e.target)
    const fullName = form.get('fullName')?.toString().trim()
    const email = form.get('email')?.toString().trim()
    const password = form.get('password')?.toString()
    const companyName = form.get('companyName')?.toString().trim()

    if (!fullName || !email || !password) {
      setError('Заполните все поля.')
      return
    }
    if (password.length < MIN_NEW_PASSWORD) {
      setError('Пароль должен быть не короче 12 символов.')
      return
    }

    if(password!==form.get('confirmPassword')){setError('Пароли не совпадают.');return}
    if(!form.get('terms')){setError('Примите условия использования.');return}
    setKnownEmail(email)
    setSubmitting(true)
    try {
      const result=await signUp({ email, password, fullName, role, companyName })
      // Supabase requires email confirmation by default in a fresh project —
      // sign-in only succeeds once that's done, so let the visitor know
      // rather than silently redirecting to a page that will bounce them.
      if(result?.session){navigate(redirectTo,{replace:true});return}
      setInfo(neutralEmailNotice+' Если письмо о регистрации пришло, перейдите по ссылке, затем войдите.')
      setTab('login')
    } catch (err) {
      setError(authMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="jet-auth min-h-screen flex flex-col">
      <h1 className="sr-only">{forgotMode?t('Восстановление доступа'):tab==='register'?t('Регистрация'):t('Вход в Jetūna')}</h1>
      <SimpleHeader center action={{ label: '✕', to: '/' }} />

      <div className="flex items-center justify-center px-5 sm:px-6 py-8 sm:py-16 pb-12 sm:pb-24">
        <div className="w-full max-w-[420px] bg-white border border-border rounded-[18px] sm:rounded-[20px] p-6 sm:p-9 sm:pb-8 shadow-[0_24px_60px_rgba(11,10,13,0.06)]">
          {forgotMode ? (
            <>
              <button
                type="button"
                onClick={closeForgot}
                className="text-xs sm:text-[13px] font-semibold text-muted-2 mb-5 sm:mb-6 hover:text-ink-2 transition-colors"
              >
                {t('← Назад ко входу')}
              </button>

              <div className="text-lg sm:text-xl font-bold text-ink-2 mb-1.5">{resendMode?t('Подтверждение почты'):t('Восстановление пароля')}</div>
              <div className="text-xs sm:text-[13px] text-muted mb-5 sm:mb-6">
                {resendMode?t('Укажите email для повторного запроса подтверждения.'):t('Укажите email аккаунта — запросим ссылку для смены пароля.')}
              </div>

              {error && (
                <div role="alert" className="bg-danger/10 border border-danger/25 text-danger text-[13px] font-semibold rounded-xl px-3.5 py-3 mb-4">
                  {t(error)}
                </div>
              )}

              {forgotSent ? (
                <div role="status" className="bg-teal/[0.12] border border-teal/30 text-teal-deep text-[13px] font-semibold rounded-xl px-3.5 py-3">
                  {t(neutralEmailNotice)}
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit}>
                  <label className="block mb-5">
                    <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">Email</span>
                    <input
                      type="email"
                      name="email"
                      required
                      autoFocus
                      defaultValue={knownEmail}
                      autoComplete="email"
                      className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={forgotSubmitting}
                    className="block w-full text-center bg-teal text-ink font-bold text-sm sm:text-[15px] py-3.5 rounded-[10px] hover:opacity-85 transition-opacity disabled:opacity-60"
                  >
                    {forgotSubmitting ? t('Отправляем…') : resendMode?t('Запросить письмо'):t('Отправить ссылку')}
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <div className="flex gap-6 sm:gap-7 border-b border-border mb-6 sm:mb-7">
                <button
                  onClick={() => {
                    setTab('login')
                    setError('')
                  }}
                  className={`text-sm font-semibold pb-3 sm:pb-3.5 border-b-2 -mb-px transition-colors ${
                    tab === 'login' ? 'text-ink-2 border-teal' : 'text-muted border-transparent'
                  }`}
                >
                  {t('Вход')}
                </button>
                <button
                  onClick={() => {
                    setTab('register')
                    setError('')
                  }}
                  className={`text-sm font-semibold pb-3 sm:pb-3.5 border-b-2 -mb-px transition-colors ${
                    tab === 'register' ? 'text-ink-2 border-teal' : 'text-muted border-transparent'
                  }`}
                >
                  {t('Регистрация')}
                </button>
              </div>

              {error && (
                <div role="alert" className="bg-danger/10 border border-danger/25 text-danger text-[13px] font-semibold rounded-xl px-3.5 py-3 mb-4">
                  {t(error)}
                </div>
              )}
              {info && !error && (
                <div role="status" className="bg-teal/[0.12] border border-teal/30 text-teal-deep text-[13px] font-semibold rounded-xl px-3.5 py-3 mb-4">
                  {t(info)}
                </div>
              )}

              {tab === 'login' ? (
                <>
                  <div className="text-lg sm:text-xl font-bold text-ink-2 mb-1.5">{t('С возвращением')}</div>
                  <div className="text-xs sm:text-[13px] text-muted mb-5 sm:mb-6">
                    {t('Войдите, чтобы сохранять афиши, подписываться на артистов и управлять регистрациями.')}
                  </div>

                  <form onSubmit={handleLogin}>
                    <label className="block mb-3.5">
                      <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">Email</span>
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        defaultValue={knownEmail}
                        required
                        className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                      />
                    </label>
                    <label className="block mb-2.5">
                      <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">{t('Пароль')}</span>
                      <input
                        type="password"
                        name="password"
                        autoComplete="current-password"
                        required
                        className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                      />
                    </label>
                    <div className="text-right mb-5">
                      <button
                        type="button"
                        onClick={()=>openForgot(false)}
                        className="text-xs sm:text-[13px] text-teal-deep font-semibold hover:underline"
                      >
                        {t('Забыли пароль?')}
                      </button>
                      <div><button type="button" className="text-xs text-teal-deep font-semibold mt-2" onClick={()=>openForgot(true)}>{t('Не пришло письмо подтверждения?')}</button></div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="block w-full text-center bg-teal text-ink font-bold text-sm sm:text-[15px] py-3.5 rounded-[10px] mb-5 hover:opacity-85 transition-opacity disabled:opacity-60"
                    >
                      {submitting ? t('Входим…') : t('Войти')}
                    </button>
                  </form>

                  {import.meta.env.VITE_NATIVE!=="1"&&<>
                  <div className="flex items-center gap-2.5 sm:gap-3 mb-4 sm:mb-5">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-[11px] sm:text-xs text-muted-light whitespace-nowrap">
                      {t('или войдите через')}
                    </span>
                    <div className="flex-1 h-px bg-border" />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-2.5 mb-5 sm:mb-6">
                    {SOCIALS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        title={s === 'Google' ? t('Войти через Google') : t('Этот способ входа пока недоступен')}
                        onClick={() => handleSocialClick(s)}
                        className="flex-1 text-center border border-border-2 rounded-[10px] py-2.5 sm:py-[11px] text-[13px] font-semibold text-[#4A473F] hover:border-muted-light transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  </>}

                  <div className="text-center text-xs sm:text-[13px] text-muted">
                    {t('Нет аккаунта?')}{' '}
                    <button onClick={() => setTab('register')} className="font-semibold text-teal-deep">
                      {t('Зарегистрироваться')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-lg sm:text-xl font-bold text-ink-2 mb-1.5">{t('Создать аккаунт')}</div>
                  <div className="text-xs sm:text-[13px] text-muted mb-5 sm:mb-6">
                    {t('Это займёт меньше минуты.')}
                  </div>

                  <div className="flex gap-2 mb-5">
                    <button
                      type="button"
                      onClick={() => setRole('buyer')}
                      className={`flex-1 text-center rounded-[10px] py-2.5 text-[13px] font-semibold border-[1.5px] transition-colors ${
                        role === 'buyer' ? 'border-teal bg-teal/[0.08] text-teal-deep' : 'border-border-2 text-muted'
                      }`}
                    >
                      {t('Ищу события')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('organizer')}
                      className={`flex-1 text-center rounded-[10px] py-2.5 text-[13px] font-semibold border-[1.5px] transition-colors ${
                        role === 'organizer' ? 'border-teal bg-teal/[0.08] text-teal-deep' : 'border-border-2 text-muted'
                      }`}
                    >
                      {t('Организую события')}
                    </button>
                  </div>

                  <form onSubmit={handleRegister}>
                    <label className="block mb-3.5">
                      <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">{t('Имя')}</span>
                      <input
                        name="fullName"
                        required
                        className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                      />
                    </label>
                    {role === 'organizer' && (
                      <label className="block mb-3.5">
                        <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">
                          {t('Компания / продюсерский центр')}
                        </span>
                        <input
                          name="companyName"
                          placeholder={t('Необязательно')}
                          className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                        />
                      </label>
                    )}
                    <label className="block mb-3.5">
                      <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">Email</span>
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        defaultValue={knownEmail}
                        required
                        className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                      />
                    </label>
                    <label className="block mb-5">
                      <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">{t('Пароль')}</span>
                      <input
                        type="password"
                        name="password"
                        required
                        minLength={MIN_NEW_PASSWORD}
                        autoComplete="new-password"
                        className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                      />
                    </label>

                    <p className="text-xs text-muted mb-3">{t('Не менее 12 символов. Используйте уникальный пароль.')}</p>
                    <label className="block mb-4"><span className="block text-xs font-semibold mb-2">{t('Повторите пароль')}</span><input type="password" name="confirmPassword" autoComplete="new-password" required minLength={MIN_NEW_PASSWORD} className="w-full border border-border-2 rounded-[10px] px-4 py-3 text-sm"/></label>
                    <label className="flex items-start gap-2 text-xs text-muted mb-5"><input type="checkbox" name="terms" required className="mt-1"/><span>{t('Принимаю')} <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-teal-deep underline">{t('условия использования')}</Link> {t('и ознакомлен с')} <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="text-teal-deep underline">{t('политикой конфиденциальности')}</Link>.</span></label>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="block w-full text-center bg-teal text-ink font-bold text-sm sm:text-[15px] py-3.5 rounded-[10px] mb-5 hover:opacity-85 transition-opacity disabled:opacity-60"
                    >
                      {submitting ? t('Создаём аккаунт…') : t('Зарегистрироваться')}
                    </button>
                  </form>

                  <div className="text-center text-xs sm:text-[13px] text-muted">
                    {t('Уже есть аккаунт?')}{' '}
                    <button onClick={() => setTab('login')} className="font-semibold text-teal-deep">
                      {t('Войти')}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}


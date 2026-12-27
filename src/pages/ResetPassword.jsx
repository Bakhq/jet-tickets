import { useLanguage } from '../lib/language.js'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import SimpleHeader from '../components/SimpleHeader.jsx'
import {MIN_NEW_PASSWORD,authMessage} from '../lib/authMessages.js'
import { useAuth } from '../context/AuthContext.jsx'

// A normal signed-in session is not proof of a recovery link.
export default function ResetPassword() {
  const {t} = useLanguage()

  const { recoveryReady, loading, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (password.length < MIN_NEW_PASSWORD) {
      setError('Пароль должен быть не короче 12 символов.')
      return
    }
    if (password !== confirm) {
      setError('Пароли не совпадают.')
      return
    }

    setSubmitting(true)
    try {
      await updatePassword(password)
      setDone(true)
    } catch (err) {
      setError(authMessage(err,'reset'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SimpleHeader center action={{ label: '✕', to: '/' }} />

      <div className="flex items-center justify-center px-5 sm:px-6 py-8 sm:py-16 pb-12 sm:pb-24">
        <div className="w-full max-w-[420px] bg-white border border-border rounded-[18px] sm:rounded-[20px] p-6 sm:p-9 sm:pb-8 shadow-[0_24px_60px_rgba(11,10,13,0.06)]">
          <div className="text-lg sm:text-xl font-bold text-ink-2 mb-1.5">{t('Новый пароль')}</div>

          {loading ? (
            <div className="text-sm text-muted py-4">{t('Проверяем ссылку…')}</div>
          ) : !recoveryReady && !done ? (
            <>
              <div className="text-xs sm:text-[13px] text-muted mb-5 sm:mb-6">
                {t('Ссылка недействительна или уже использована — запросите восстановление пароля ещё раз.')}
              </div>
              <Link
                to="/auth"
                className="block w-full text-center bg-teal text-ink font-bold text-sm sm:text-[15px] py-3.5 rounded-[10px] hover:opacity-85 transition-opacity"
              >
                {t('Вернуться ко входу')}
              </Link>
            </>
          ) : done ? (
            <>
              <div role="status" className="bg-teal/[0.12] border border-teal/30 text-teal-deep text-[13px] font-semibold rounded-xl px-3.5 py-3 mb-5">
                {t('Пароль изменён.')}
              </div>
              <Link
                to="/account"
                className="block w-full text-center bg-teal text-ink font-bold text-sm sm:text-[15px] py-3.5 rounded-[10px] hover:opacity-85 transition-opacity"
              >
                {t('В личный кабинет')}
              </Link>
            </>
          ) : (
            <>
              <div className="text-xs sm:text-[13px] text-muted mb-5 sm:mb-6">
                {t('Придумайте новый пароль для входа.')}
              </div>

              {error && (
                <div role="alert" className="bg-danger/10 border border-danger/25 text-danger text-[13px] font-semibold rounded-xl px-3.5 py-3 mb-4">
                  {t(error)}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <label className="block mb-3.5">
                  <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">{t('Новый пароль')}</span>
                  <input
                    type="password"
                    required
                    minLength={MIN_NEW_PASSWORD}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                  />
                </label>
                <label className="block mb-5">
                  <span className="block text-xs sm:text-[13px] font-semibold text-[#4A473F] mb-2">{t('Повторите пароль')}</span>
                  <input
                    type="password"
                    required
                    minLength={MIN_NEW_PASSWORD}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="w-full border border-border-2 rounded-[10px] px-3.5 sm:px-4 py-3 text-sm text-ink-2 outline-none focus:border-teal"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="block w-full text-center bg-teal text-ink font-bold text-sm sm:text-[15px] py-3.5 rounded-[10px] hover:opacity-85 transition-opacity disabled:opacity-60"
                >
                  {submitting ? t('Сохраняем…') : t('Сохранить пароль')}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

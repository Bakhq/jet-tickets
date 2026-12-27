import { useLanguage } from '../lib/language.js'
import {useState} from 'react'
import {useAuth} from '../context/AuthContext.jsx'
import {authMessage,neutralEmailNotice} from '../lib/authMessages.js'
export default function AccountSecurity(){
  const {t} = useLanguage()

 const {user,sendPasswordReset}=useAuth()
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState(false)
 const email=user?.email
 async function request(){
  if(!email||busy||notice&&!error)return
  setBusy(true);setError(false);setNotice('')
  try{await sendPasswordReset(email);setNotice(neutralEmailNotice)}
  catch(e){setError(true);setNotice(authMessage(e))}
  finally{setBusy(false)}
 }
 return <div className="bg-white border border-border rounded-2xl p-5 sm:p-7 max-w-[640px]">
  <h3 className="font-bold text-lg text-ink-2 mb-3">{t('Электронная почта')}</h3>
  <div className="break-all text-sm font-medium">{email||t('Не указана')}</div>
  <p className="text-sm text-muted mt-2">{user?.email_confirmed_at?t('Почта подтверждена.'):t('Подтверждение почты не отображается для этого аккаунта.')}</p>
  <div className="border-t border-border pt-5 mt-5">
   <h3 className="font-bold text-lg text-ink-2 mb-2">{t('Пароль')}</h3>
   <p className="text-sm text-muted mb-4">{t('Чтобы изменить пароль, запросите ссылку восстановления на email аккаунта. Никому её не передавайте.')}</p>
   <button type="button" className="secondary-action" disabled={!email||busy||!!notice&&!error} onClick={request}>{busy?t('Запрашиваем…'):t('Запросить ссылку для смены пароля')}</button>
   {notice&&<p role={error?'alert':'status'} className="text-sm mt-3">{t(notice)}</p>}
  </div>
 </div>
}

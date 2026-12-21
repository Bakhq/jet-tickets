import {useState} from 'react'
import {useAuth} from '../context/AuthContext.jsx'
import {authMessage,neutralEmailNotice} from '../lib/authMessages.js'
export default function AccountSecurity(){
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
  <h3 className="font-bold text-lg text-ink-2 mb-3">Электронная почта</h3>
  <div className="break-all text-sm font-medium">{email||'Не указана'}</div>
  <p className="text-sm text-muted mt-2">{user?.email_confirmed_at?'Почта подтверждена.':'Подтверждение почты не отображается для этого аккаунта.'}</p>
  <div className="border-t border-border pt-5 mt-5">
   <h3 className="font-bold text-lg text-ink-2 mb-2">Пароль</h3>
   <p className="text-sm text-muted mb-4">Чтобы изменить пароль, запросите ссылку восстановления на email аккаунта. Никому её не передавайте.</p>
   <button type="button" className="secondary-action" disabled={!email||busy||!!notice&&!error} onClick={request}>{busy?'Запрашиваем…':'Запросить ссылку для смены пароля'}</button>
   {notice&&<p role={error?'alert':'status'} className="text-sm mt-3">{notice}</p>}
  </div>
 </div>
}

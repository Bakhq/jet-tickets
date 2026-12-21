export const MIN_NEW_PASSWORD=12
export function authMessage(error,operation='login'){
 const code=error?.code||''
 if(code==='over_email_send_rate_limit'||code==='over_request_rate_limit'||error?.status===429)return 'Слишком много запросов. Подождите несколько минут и попробуйте снова.'
 if(code==='email_not_confirmed')return 'Подтвердите почту по ссылке из письма или запросите новое письмо.'
 if(code==='invalid_credentials'||error?.message==='Invalid login credentials')return 'Неверный email или пароль.'
 if(code==='weak_password')return 'Выберите более надёжный пароль.'
 if(code==='same_password')return 'Новый пароль должен отличаться от предыдущего.'
 if(operation==='reset')return 'Не удалось сохранить пароль. Проверьте ссылку и попробуйте снова.'
 return 'Не удалось выполнить запрос. Попробуйте позже или обратитесь в поддержку.'
}
export const neutralEmailNotice='Если этот адрес подходит для запроса, письмо будет отправлено. Проверьте входящие и папку «Спам».'

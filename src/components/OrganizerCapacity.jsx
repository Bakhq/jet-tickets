import {useState} from 'react'
import {supabase} from '../lib/supabaseClient.js'

const notices={
  saved:'Количество билетов сохранено.',
  stale:'Лимит уже изменён. Обновите страницу.',
  locked:'Есть заказы. Изменение количества заблокировано.',
  minimum:'Количество меньше лимита на одного покупателя.',
  unavailable:'Тариф недоступен для изменения.',
  invalid:'Укажите целое число от 1 до 1 000 000.'
}

export default function OrganizerCapacity({tier,onSaved}){
  const [saved,setSaved]=useState(Number(tier.qty))
  const [value,setValue]=useState(tier.qty==="0"?"":tier.qty)
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const valid=/^[1-9]\d{0,6}$/.test(value)&&Number(value)<=1000000
  async function save(){
    if(!valid||busy)return
    setBusy(true)
    try{
      const {data,error}=await supabase.rpc('organizer_capacity',{
        tier_id_arg:tier.id,previous_limit:saved,new_limit:Number(value)
      })
      if(error||!Object.prototype.hasOwnProperty.call(notices,data))throw Error()
      if(data==='saved'){setSaved(Number(value));onSaved?.(value)}
      setNotice(notices[data])
    }catch{setNotice('Не удалось подтвердить изменение. Обновите страницу и проверьте лимит.')}
    finally{setBusy(false)}
  }
  return <div className="mt-4 border-t border-border pt-4">
    <strong>{tier.name} · {Number(tier.price).toLocaleString('ru-RU')} ₽</strong>
    <div className="mt-1 text-sm">Лимит · {saved||'не задан'} · Продано · {tier.sold}</div>
    {tier.sold>0?<p>После начала продаж лимит заблокирован.</p>:<>
      <label className="block my-3 text-sm">Количество билетов
        <input inputMode="numeric" autoComplete="off" maxLength={7} value={value}
          onChange={e=>{setValue(e.target.value);setNotice('')}} disabled={busy}
          className="block w-full mt-2 p-3 rounded-xl border border-border text-base"/>
      </label>
      <button type="button" className="bg-teal rounded-xl font-semibold px-4 py-3 disabled:opacity-50"
        disabled={busy||!valid||saved===Number(value)} onClick={save}>
        {busy?'Сохраняем…':'Сохранить количество'}
      </button>
      <div role="status" className="text-sm mt-2">{!valid&&value!==""?notices.invalid:notice}</div>
    </>}
  </div>
}


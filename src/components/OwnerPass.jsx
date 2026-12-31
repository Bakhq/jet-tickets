import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabaseClient.js'

const banks={sber:'Сбербанк',tbank:'Т-Банк'}
export default function OwnerPass({standalone=false}){
 const [info,set]=useState(null),[busy,lock]=useState(false),[error,fail]=useState(false)
 const [checked,verify]=useState(false)
 async function run(step,dest=null){
   if(busy)return
   lock(true);fail(false);verify(false)
   try{
     const {data,error}=await supabase.rpc('owner_pass_step',{step,dest,attempt_id:info?.attempt||null})
     if(error||!data)throw Error()
     set(data)
   }catch{set(null);fail(true)}finally{lock(false)}
 }
 useEffect(()=>{
   if(standalone)run('read')
 },[standalone])
 const panel=<section className="rounded-2xl border border-border p-5 my-5 space-y-3">
 <h2 className="text-xl font-bold">Закрытая покупка · только владелец</h2>
 <p>Бахром Кодир · 2 мая 2027 · 18:00 МСК · 1 билет · 2 000 ₽</p>
 {error&&<p role="alert">Статус не получен. Не переводите повторно. Проверьте двухфакторный вход и обновите статус.</p>}
 <button type="button" className="secondary-action" disabled={busy} onClick={()=>run('read')}>{info?'Обновить статус':'Проверить доступ'}</button>
 {info?.issued?<div>Заказ {info.number} оформлен. <Link className="underline" to="/account?section=tickets">Мои билеты →</Link></div>:info&&<>
 <p>Это перевод между своими счетами. Jetūna не отправляет деньги и не получает подтверждение банка. После ручной сверки будет выпущен действующий билет, в отчётах появится оплаченный заказ на 2 000 ₽. Самоперевод не является выручкой от стороннего покупателя.</p>
 {!info.attempt?<><p>Выберите банк получателя для покупки билета. Перевод выполняется отдельно в банковском приложении.</p>
 {Object.entries(banks).map(([id,name])=><button type="button" key={id} disabled={busy} className="secondary-action mr-2" onClick={()=>run('prepare',id)}>Купить билет · {name}</button>)}</>:<>
 <p className="font-bold">{banks[info.dest==='sber'?'tbank':'sber']} → {banks[info.dest]} · 2 000 ₽</p>
 <p>В приложении банка отправителя выберите перевод себе по СБП по своему номеру. Проверьте ФИО, номер, банк и сумму. Если деньги уже отправлены, не повторяйте перевод. Проверьте зачисление в банке получателя.</p>
 <label className="block"><input type="checkbox" checked={checked} onChange={e=>verify(e.target.checked)}/> Подтверждаю поступление 2 000 ₽ на свой счёт в банке «{banks[info.dest]}» и выпуск одного билета.</label>
 <button type="button" className="primary-action disabled:opacity-40 mr-2" disabled={!checked||busy} onClick={()=>run('received',info.dest)}>Выпустить билет</button>
 <button type="button" disabled={busy||checked} className="secondary-action" onClick={()=>run('cancel')}>Перевода не было · отменить</button>
 </>}
 </>}
 </section>
 if(!standalone)return panel
 return <main className="jet-discovery min-h-screen">
   <div className="mx-auto max-w-2xl px-5 py-10">
    <Link className="underline" to="/events/bakhrom-kodir-kvartirnik-2027">← Вернуться к событию</Link>
    <h1 className="text-3xl font-bold mt-6">{info?.issued?'Билет оформлен':'Оформление билета'}</h1>
    <p className="mt-2">Москва · Свободная рассадка · 12+</p>
    {panel}
   </div>
 </main>
}

import {useLanguage} from '../lib/language.js'

export function checkPlan(rows,deadline){
 const names=new Set()
 for(const row of rows){
   const key=row.name.trim().toLowerCase()
   if(!key||names.has(key))return 'Укажите разные названия тарифов.'
   names.add(key)
   if(![row.price,row.capacity].every(v=>/^[1-9]\d{0,6}$/.test(v)&&Number(v)<=1000000))
     return 'Цена и количество должны быть целыми числами от 1 до 1 000 000.'
   if(row.start && row.end && row.start>=row.end)return 'Начало продаж должно быть раньше окончания.'
   if(row.start>=deadline||row.end>deadline)return 'Проверьте период продаж. Продажи должны завершиться до начала события или в момент его начала.'
 }
 return ''
}

export default function TierPlan({rows,onChange}){
 const {lang}=useLanguage()
 const t=(ru,tj)=>lang==='tg'?tj:ru
 const fields=[
  ['name',t('Название тарифа','Номи навъи чипта'),'text'],
  ['price',t('Цена, ₽','Нарх, ₽'),'text'],
  ['capacity',t('Количество мест','Шумораи ҷойҳо'),'text'],
  ['start',t('Старт продаж, МСК','Оғози фурӯш, вақти Маскав'),'datetime-local'],
  ['end',t('Конец продаж, МСК','Анҷоми фурӯш, вақти Маскав'),'datetime-local']
 ]
 const total=rows.reduce((n,r)=>n+(Number(r.capacity)||0),0)
 return <section className="bg-white border border-border rounded-2xl p-5 mb-6">
  <h2 className="font-bold">{t('Билетные тарифы','Навъҳои чипта')}</h2>
  <p className="text-sm text-muted mt-2">{t('Тарифы утвердит администратор вместе с афишей. Даты необязательны. Продажи отключены.','Маъмур навъҳои чиптаро бо эълон тасдиқ мекунад. Санаҳо ихтиёрӣ ҳастанд. Фурӯш ғайрифаъол аст.')}</p>
  {rows.map((row,i)=><fieldset key={i} className="min-w-0 border-t mt-4 pt-3">
   <legend className="font-semibold">{t('Тариф','Навъ')} {i+1}</legend>
   <div className="grid gap-3 sm:grid-cols-2">
    {fields.map(([key,label,type])=><label key={key} className={'min-w-0 text-sm '+(key==='name'?'sm:col-span-2':'')}>
     {label}
     <input type={type} value={row[key]} inputMode={['price','capacity'].includes(key)?'numeric':undefined}
       maxLength={key==='name'?60:undefined} className="block min-w-0 w-full border rounded-xl p-3 mt-1 text-base"
       onChange={e=>onChange(rows.map((item,j)=>j===i?{...row,[key]:e.target.value}:item))}/>
    </label>)}
   </div>
   <button type="button" className="text-danger py-3" onClick={()=>onChange(rows.filter((_,j)=>j!==i))}>{t('Удалить тариф','Нест кардани навъ')} {i+1}</button>
  </fieldset>)}
  <div className="flex flex-wrap gap-3 items-center mt-4">
   <button type="button" className="secondary-action" disabled={rows.length>=10}
    onClick={()=>onChange([...rows,{name:'',price:'',capacity:'',start:'',end:''}])}>{t('Добавить тариф','Иловаи навъ')}</button>
   {!!rows.length&&<strong>{t('Всего мест','Ҳамагӣ ҷойҳо')} · {total.toLocaleString('ru-RU')}</strong>}
  </div>
 </section>
}

import {attendance} from '../lib/attendance.mjs'
import {download} from '../lib/downloadCsv.js'

const fmt=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'})
const clock=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',timeStyle:'short'})
const interval=start=>fmt.format(start)+'–'+clock.format(start+900000)

export default function Attendance({rows,t,updated,auto,toggle,event}){
 const {groups,checked,left,free,refunds,refundEntries,bins,peak}=attendance(rows)
 const total=checked+left
 const labels={order:t('Оплаченные заказы','Фармоишҳои пардохтшуда'),guest:t('Приглашения','Даъватҳо')}
 const headers=[t('Категория','Гурӯҳ'),t('Отмечено','Қайд шуд'),t('Без отметки','Бе қайд')]
 const lines=Object.entries(groups).map(([k,v])=>[labels[k],v.checked,v.left])
 const freeTitle=t('Без контроля входа','Бе назорати вуруд')
 const refundTitle=t('Возвраты и заявки на возврат','Баргардониҳо ва дархостҳо')
 const excluded=t('Отметки по этим заказам','Қайдҳои ин фармоишҳо')
 const peakTitle=t('Пик входа','Авҷи вуруд')
 const save=()=>download(new Date(updated).toISOString().slice(0,10),[
  [event,fmt.format(updated)+' МСК'],headers,...lines,[freeTitle,free],[refundTitle,refunds],[excluded,refundEntries],
  [],[t('Интервал (МСК)','Фосила (Москва)'),headers[1]],...bins.map(([at,n])=>[interval(at),n])
 ],'attendance')
 return <details className="rounded-2xl border border-border p-3 my-2" onToggle={e=>{if(!e.currentTarget.open)toggle(false)}}>
  <summary className="font-bold cursor-pointer">{t('Сводка по входу','Хулосаи вуруд')}</summary>
  <div className="flex flex-wrap gap-3 justify-between my-3 text-sm">
   <span>{t('Обновлено','Нав шуд')} · {fmt.format(updated)} МСК</span>
   <label><input type="checkbox" checked={auto} onChange={e=>toggle(e.target.checked)}/> {t('Обновлять каждую минуту','Ҳар дақиқа нав кардан')}</label>
  </div>
  <p className="text-sm break-words">{event} · {t('По текущим фильтрам. Групповой заказ считается один раз.','Бо филтрҳои ҷорӣ. Фармоиши гурӯҳӣ як бор ҳисоб мешавад.')}</p>
  <div className="my-3 font-bold">{headers[1]} — {checked} / {total} · {t('Осталось','Боқӣ монд')} — {left}</div>
  {total>0&&<progress className="w-full accent-teal-700" aria-label={headers[1]} max={total} value={checked}/>}
  <table className="w-full text-sm text-left table-fixed">
   <thead><tr>{headers.map((v,i)=><th key={v} className={i?'break-words text-right':'w-1/2'}>{v}</th>)}</tr></thead>
   <tbody>{lines.map(line=><tr key={line[0]} className="border-t">{line.map((v,i)=><td key={i} className={i?'text-right':'py-2 break-words'}>{v}</td>)}</tr>)}</tbody>
  </table>
  <p className="text-muted text-sm">{t('Вне расчёта','Берун аз ҳисоб')} · {freeTitle} — {free} · {refundTitle} — {refunds} · {excluded} — {refundEntries}</p>
  {bins.length>0&&<>
   <h3 className="font-semibold mt-4">{peakTitle} · {interval(peak[0])} МСК · {peak[1]}</h3>
   <div className="max-h-52 overflow-auto my-2" tabIndex={0}>
    {bins.map(([at,n])=><div key={at} className="flex items-center gap-2 text-xs py-1">
     <span>{interval(at)}</span>
     <div className="flex-1 rounded bg-gray-100"><div className="h-2 rounded bg-teal" style={{width:100*n/peak[1]+'%'}}/></div>
     <strong>{n}</strong>
    </div>)}
   </div>
  </>}
  <button className="secondary-action mt-3" disabled={!rows.length} onClick={save}>{t('Сводка CSV','Хулоса CSV')}</button>
 </details>
}

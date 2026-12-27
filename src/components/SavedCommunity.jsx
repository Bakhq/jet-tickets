import { useLanguage } from '../lib/language.js'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {listArtists} from '../lib/culture.js'
import EventCard from './EventCard.jsx'
import OrganizerCard from './OrganizerCard.jsx'
import {changeSaved,listSaved,listPublicOrganizers,localFavorites,setLocalFavorite} from '../lib/community.js'
import {listEvents} from '../lib/api.js'
export default function SavedCommunity({kind='favorites',uid=null}){
  const {t} = useLanguage()

 const [state,setState]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 const isFavorite=kind==='favorites',isArtist=kind==='artists'
 useEffect(()=>{let active=true;setState(null);setError(false);const records=isFavorite?listEvents():isArtist?listArtists():listPublicOrganizers();Promise.all([uid?listSaved(kind,uid):Promise.resolve([...localFavorites()]),records]).then(([ids,rows])=>{if(active)setState({ids,rows})}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[kind,uid,retry])
 const key=row=>isFavorite?(uid?row.dbId:row.id):isArtist?row.slug:row.organizer_id
 const rows=(state?.rows||[]).filter(row=>state?.ids.includes(key(row)))
 const importable=uid&&isFavorite?(state?.rows||[]).filter(row=>localFavorites().has(row.id)&&!state.ids.includes(row.dbId)):[]
 async function removeId(id){if(busy)return;setBusy(true);setNotice('');try{if(uid)await changeSaved(kind,uid,id,false);else setLocalFavorite(id,false);setRetry(n=>n+1)}catch{setNotice('Не удалось удалить запись.')}finally{setBusy(false)}}
 async function importLocal(){if(busy||!uid)return;setBusy(true);setNotice('');try{for(const e of importable)await changeSaved('favorites',uid,e.dbId,true);setRetry(n=>n+1);setNotice('Сохранённые события перенесены в аккаунт.')}catch{setNotice('Не удалось перенести все события. Можно повторить.');setRetry(n=>n+1)}finally{setBusy(false)}}
 return <div>
 <p className="text-sm text-muted mb-5">{isFavorite?(uid?t('События сохранены в вашем аккаунте.'):t('События сохранены только в этом браузере. Войдите, чтобы перенести их в аккаунт.')):isArtist?t('Подписки на артистов. Новые афиши появятся в уведомлениях.'):t('Подписки на организаторов. Новые афиши появятся в уведомлениях.')}</p>
 {error?<div className="events-empty"><h3>{t('Не удалось загрузить список')}</h3><button className="secondary-action" onClick={()=>setRetry(n=>n+1)}>{t('Повторить попытку')}</button></div>:state===null?<p role="status">{t('Загрузка…')}</p>:<>
 {importable.length>0&&<div className="bg-white border border-border rounded-xl p-4 mb-5"><p>{t('На этом устройстве есть сохранённые события (')}{importable.length}).</p><button className="secondary-action mt-2" disabled={busy} onClick={importLocal}>{t('Перенести в мой аккаунт')}</button></div>}
 {notice&&<p role="status" className="text-muted mb-3">{t(notice)}</p>}
 {!rows.length?<div className="events-empty"><div><h3>{isFavorite?t('Пока нет сохранённых событий'):t('Пока нет подписок')}</h3><p>{isFavorite?t('Нажмите на сердце на странице мероприятия.'):isArtist?t('Откройте страницу артиста и подпишитесь.'):t('Откройте страницу организатора и подпишитесь.')}</p></div><Link className="secondary-action" to={isFavorite?'/catalog':isArtist?'/artists':'/community'}>{isFavorite?t('Смотреть афишу'):isArtist?t('Найти артистов'):t('Найти организаторов')}</Link></div>:<div className="community-grid">{rows.map(row=><div key={key(row)} className="flex flex-col gap-2 min-w-0">{isFavorite?<EventCard event={row}/>:isArtist?<Link className="culture-artist-card p-5" to={'/artists/'+row.slug}><h2>{row.display_name}</h2><span className="inline-action">{t('Страница артиста ↗')}</span></Link>:<OrganizerCard profile={row}/>}<button disabled={busy} className="rsvp-secondary" onClick={()=>removeId(key(row))}>{isFavorite?t('Убрать из избранного'):t('Отписаться')}</button></div>)}</div>}
 {state.ids.length>rows.length&&<div className="mt-4"><p className="text-sm text-muted mb-2">{t('Некоторые сохранённые записи недоступны: страницы или события сняты с публикации.')}</p>{state.ids.filter(id=>!rows.some(row=>key(row)===id)).map(id=><div key={id} className="flex items-center justify-between gap-3 border-b border-border py-3"><span>{t('Недоступная запись')}</span><button disabled={busy} className="rsvp-secondary" onClick={()=>removeId(id)}>{t('Удалить')}</button></div>)}</div>}
 </>}
 </div>
}

import {Link} from 'react-router-dom'
import {useAuth} from '../context/AuthContext.jsx'
import {useLanguage} from '../lib/language.js'

export default function OwnerTicketLink(){
 const {user,isAdmin,profileError,reloadProfile}=useAuth()
 const {lang}=useLanguage()
 const tj=lang==='tg'
 if(!user?.id||user.is_anonymous)return null
 if(profileError)return <button type="button" className="underline m-4" onClick={reloadProfile}>{tj?'Профилро аз нав бор кунед':'Профиль не загрузился. Повторить'}</button>
 if(!isAdmin)return null
 return <aside style={{margin:'16px auto',width:'92%',maxWidth:960,background:'#053f37',color:'white',padding:18,borderRadius:18,display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12}}>
   <div><strong>{tj?'Баҳром Қодир · 2 майи 2027':'Бахром Кодир · 2 мая 2027'}</strong>
   <div style={{fontSize:14}}>{tj?'Хариди шахсӣ · 1 чипта':'Закрытая покупка · 1 билет'}</div></div>
   <Link to="/account/owner-ticket" style={{display:'inline-flex',padding:'13px 18px',borderRadius:12,background:'#91f7df',color:'#053f37',fontWeight:700}}>{tj?'Харидани чипта':'Купить билет'} · 2 000 ₽</Link>
 </aside>
}

;(function(){
 const retry=document.querySelector('#retry')
 const status=document.querySelector('#connection')
 if(!retry)return
 if(location.pathname!=='/offline.html'){
  retry.addEventListener('click',event=>{
   event.preventDefault()
   location.reload()
  })
 }
 window.addEventListener('online',()=>{
  status.textContent='Сеть снова доступна. Можно повторить подключение.'
 })
 window.addEventListener('offline',()=>{status.textContent='Нет связи с сетью.'})
})()
;(()=>{
 const key='jetuna-public-schedule-v1'
 let copy
 try{
  copy=JSON.parse(localStorage.getItem(key))
  if(!copy||!Number.isFinite(copy.at)||!Array.isArray(copy.events))return
  const age=Date.now()-copy.at
  if(age<0||age>7*86400000){localStorage.removeItem(key);return}
 }catch{return}
 const input=document.querySelector('input'),container=document.querySelector('#events')
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date())
 const rows=copy.events.filter(e=>e&&e.day>=today&&typeof e.title==='string')
 if(!rows.length)return
 document.querySelector('#empty').hidden=true
 document.querySelector('#snapshot').hidden=false
 document.querySelector('#updated').textContent='Сохранено '+new Date(copy.at).toLocaleString('ru-RU')+'. Расписание могло измениться. Перед поездкой проверьте афишу онлайн.'
 function render(){
  container.textContent=''
  for(const e of rows){
   const info=[e.day.split('-').reverse().join('.'),e.time,e.city,e.venue].filter(Boolean).join(' · ')
   if(!(e.title+' '+info).toLowerCase().includes(input.value.toLowerCase().trim()))continue
   const item=document.createElement('article'),title=document.createElement('strong'),meta=document.createElement('p')
   title.textContent=e.title
   meta.textContent=info
   item.append(title,meta)
   container.append(item)
  }
  if(!container.children.length)container.textContent='Ничего не найдено'
 }
 input.addEventListener('input',render)
 render()
})()

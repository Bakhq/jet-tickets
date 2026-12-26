import {useRef,useState} from 'react'
const prefix='#demo-gift='

export function DemoGiftLink({event,tier}){
  const [notice,setNotice]=useState('')
  const field=useRef(null)
  const url='https://jetona.ru/events/'+encodeURIComponent(event.id)+'/'+prefix+encodeURIComponent(tier.id)
  const text='Демонстрация подарка Jetūna · не является билетом'
  async function copy(){
    try{
      await navigator.clipboard.writeText(url)
      setNotice('Демоссылка скопирована')
    }catch{
      field.current?.select()
      setNotice('Скопируйте выделенную ссылку вручную')
    }
  }
  return <section className="grid gap-2 text-sm">
    <h4 className="font-semibold text-base">Проверить на другом устройстве</h4>
    <div>Это общедоступный пример без имени и поздравления. При каждом открытии тест начинается заново.</div>
    <input ref={field} aria-label="Демоссылка на подарок" className="w-full min-w-0 bg-white rounded-xl p-3" readOnly value={url} onFocus={e=>e.target.select()}/>
    <button type="button" className="rounded-xl bg-teal text-ink py-3 font-semibold" onClick={copy}>Скопировать демоссылку</button>
    {notice&&<div role="status">{notice}</div>}
    <div className="grid grid-cols-2 gap-2 text-center">
      <a className="rounded-xl border border-border-2 py-3" target="_blank" rel="noopener noreferrer" href={'https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(text)}>Telegram</a>
      <a className="rounded-xl border border-border-2 py-3" target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(text+' '+url)}>WhatsApp</a>
    </div>
  </section>
}

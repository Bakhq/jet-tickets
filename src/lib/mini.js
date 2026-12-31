let launchData=''
export function consumeLaunch(){
  const raw=launchData
  launchData=''
  return raw
}
function launch(){
  if(typeof window==='undefined'||window.top!==window.self||window.location.pathname!=='/')return
  const params=new URLSearchParams(window.location.search)
  const lang=params.get('mini')
  if(lang!=='ru'&&lang!=='tj')return
  const slug=params.get('event')||''
  const manage=params.get('manage')||''
  const path=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(manage)
    ?'/organizer/events/'+manage+'/edit'
    :/^[a-z0-9][a-z0-9-]{0,159}$/i.test(slug)?'/events/'+slug:'/'
  launchData=new URLSearchParams(window.location.hash.slice(1)).get("tgWebAppData")||""
  window.history.replaceState(null,'',path)
  return lang
}
export const miniLang=launch()

export function postNative(eventType,eventData={}){
  try{
    if(window.TelegramWebviewProxy?.postEvent){
      window.TelegramWebviewProxy.postEvent(eventType,JSON.stringify(eventData))
    }else window.external?.notify?.(JSON.stringify({eventType,eventData}))
  }catch{/* Navigation also works without a native bridge. */}
}

import { useEffect, useState } from 'react'
import { listEvents } from './api.js'
import { dateKey } from './discovery.js'
import { isSupabaseConfigured } from './supabaseClient.js'

export function useUpcomingEvents() {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({
    events: [], loading: isSupabaseConfigured, error: !isSupabaseConfigured
  })
  useEffect(() => {
    if (!isSupabaseConfigured) return
    const controller = new AbortController()
    const { signal } = controller
    const fail = () => setState({events: [], loading: false, error: true})
    const timeout = setTimeout(() => {
      controller.abort()
      fail()
    }, 10000)
    listEvents({fromDate: dateKey(), signal}).then(rows => {
      if (signal.aborted) return
      const today = dateKey()
      try{
        const events=rows.filter(e=>e.status==="active"&&e.rawDate>=today).slice(0,200).map(e=>({title:e.title,day:e.rawDate,time:e.time,city:e.city,venue:e.venue}))
        localStorage.setItem("jetuna-public-schedule-v1",JSON.stringify({at:Date.now(),events}))
      }catch{ /* Storage may be disabled. */ }
      setState({events: rows.filter(e => e.rawDate >= today), loading: false, error: false})
    }).catch(() => {
      if (!signal.aborted) fail()
    }).finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [attempt])

  function retry() {
    setState({events: [], loading: true, error: false})
    setAttempt(n => n + 1)
  }
  return {...state, attempt, retry}
}

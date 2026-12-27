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

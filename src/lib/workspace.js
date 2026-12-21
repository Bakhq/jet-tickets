import { supabase } from './supabaseClient.js'

export const WORKSPACE_STATUSES = {
  active: 'Опубликовано', pending_review: 'На модерации', rejected: 'На доработку',
  draft: 'Черновик', completed: 'Завершено', cancelled: 'Отменено',
}
export async function workspaceAnalytics(days, admin = false) {
  const { data, error } = await supabase.rpc('workspace_analytics', { p_days: days, p_admin: admin })
  if (error) throw error
  if (!data || !Array.isArray(data.events) || !Array.isArray(data.daily) || data.days !== days || !/^\d{4}-\d{2}-\d{2}$/.test(data.start)) throw Error('Invalid analytics response')
  return data
}
export function summarizeWorkspace(data, eventId = '') {
  const events = data.events.filter(e => !eventId || e.id === eventId)
  const ids = new Set(events.map(e => e.id))
  const days = new Map()
  for (let i=0;i<data.days;i++) {
    const date=new Date(data.start+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+i)
    days.set(date.toISOString().slice(0,10),0)
  }
  for (const d of data.daily) if (ids.has(d.event_id) && days.has(d.day)) days.set(d.day, days.get(d.day)+Number(d.views))
  return {events,trend:[...days].map(([day,views])=>({day,views})), totals:events.reduce((a,e)=>({views:a.views+Number(e.views),favorites:a.favorites+Number(e.favorites),registrations:a.registrations+Number(e.registrations)}),{views:0,favorites:0,registrations:0})}
}

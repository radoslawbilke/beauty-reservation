import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'
import type { WorkingHours } from '@/types/domain'
import { ApiError } from '@/utils/errors'
import { unwrap } from './helpers'

// Postgres zwraca czas jako „09:00:00”, front używa „09:00”
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null)
const toWorkingHours = (r: Tables<'working_hours'>): WorkingHours => ({
  weekday: r.weekday,
  opensAt: hhmm(r.opens_at),
  closesAt: hhmm(r.closes_at),
})

export async function listWorkingHours(): Promise<WorkingHours[]> {
  const rows = unwrap(await supabase.from('working_hours').select('*').order('weekday'))
  return rows.map(toWorkingHours)
}

export async function saveWorkingHours(hours: WorkingHours[]): Promise<WorkingHours[]> {
  const rows = unwrap(
    await supabase
      .from('working_hours')
      .upsert(
        hours.map((h) => ({ weekday: h.weekday, opens_at: h.opensAt, closes_at: h.closesAt })),
        { onConflict: 'weekday' },
      )
      .select(),
  )
  if (rows.length !== hours.length) throw new ApiError('forbidden')
  return rows.map(toWorkingHours).sort((a, b) => a.weekday - b.weekday)
}

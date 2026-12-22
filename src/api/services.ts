import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'
import type { Service, ServiceInput } from '@/types/domain'
import { oneRow, unwrap } from './helpers'

const toService = (r: Tables<'services'>): Service => ({
  id: r.id,
  name: r.name,
  durationMinutes: r.duration_minutes,
  price: Number(r.price),
  isActive: r.is_active,
})

export async function listServices(): Promise<Service[]> {
  const rows = unwrap(await supabase.from('services').select('*'))
  return rows.map(toService).sort((a, b) => a.name.localeCompare(b.name, 'pl'))
}

export interface ServiceListItem extends Service {
  hasAppointments: boolean
}

/** Cennik dla admina: dodatkowo, czy usługa ma wizyty (także anulowane), bo takiej nie da się usunąć. */
export async function listServicesWithUsage(): Promise<ServiceListItem[]> {
  const rows = unwrap(
    await supabase
      .from('services')
      .select('*, appointments(id)')
      .limit(1, { referencedTable: 'appointments' }), // wystarczy wiedzieć, czy jest choć jedna
  )
  return rows
    .map(({ appointments, ...s }) => ({
      ...toService(s),
      hasAppointments: appointments.length > 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
}

const fromServiceInput = (s: ServiceInput) => ({
  name: s.name,
  duration_minutes: s.durationMinutes,
  price: s.price,
  is_active: s.isActive,
})

export async function createService(input: ServiceInput): Promise<Service> {
  const rows = unwrap(await supabase.from('services').insert(fromServiceInput(input)).select())
  return toService(oneRow(rows))
}

export async function updateService(id: string, input: ServiceInput): Promise<Service> {
  const rows = unwrap(
    await supabase.from('services').update(fromServiceInput(input)).eq('id', id).select(),
  )
  return toService(oneRow(rows))
}

/** Tylko admin (RLS) i tylko usługa bez wizyt (FK restrict → service_in_use). */
export async function deleteService(id: string): Promise<void> {
  const rows = unwrap(await supabase.from('services').delete().eq('id', id).select('id'))
  oneRow(rows)
}

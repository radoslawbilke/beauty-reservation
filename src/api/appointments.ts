import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert } from '@/types/database'
import type { Appointment, AppointmentInput } from '@/types/domain'
import { oneRow, unwrap } from './helpers'

const toAppointment = (r: Tables<'appointments'>): Appointment => ({
  id: r.id,
  clientId: r.client_id,
  serviceId: r.service_id,
  startAt: r.start_at,
  endAt: r.end_at,
  durationMinutes: r.duration_minutes,
  price: Number(r.price),
  status: r.status,
  cancelReason: r.cancel_reason,
  notes: r.notes,
  createdAt: r.created_at,
  createdBy: r.created_by,
  updatedAt: r.updated_at,
  updatedBy: r.updated_by,
})

/** Wizyty, które choć częściowo przypadają na zakres [from, to). */
export async function listAppointments(from: Date, to: Date): Promise<Appointment[]> {
  const rows = unwrap(
    await supabase
      .from('appointments')
      .select('*')
      .lt('start_at', to.toISOString())
      .gt('end_at', from.toISOString())
      .order('start_at'),
  )
  return rows.map(toAppointment)
}

export async function listClientAppointments(clientId: string): Promise<Appointment[]> {
  const rows = unwrap(
    await supabase
      .from('appointments')
      .select('*')
      .eq('client_id', clientId)
      .order('start_at', { ascending: false }),
  )
  return rows.map(toAppointment)
}

export async function getAppointment(id: string): Promise<Appointment | null> {
  const row = unwrap(await supabase.from('appointments').select('*').eq('id', id).maybeSingle())
  return row ? toAppointment(row) : null
}

/**
 * Koniec, czas trwania i cenę liczy trigger appointments_before_write z usługi, więc ich nie
 * wysyłamy. Typ wygenerowany z bazy wymaga ich, bo kolumny są NOT NULL bez wartości domyślnej.
 */
type AppointmentWrite = Omit<TablesInsert<'appointments'>, 'end_at' | 'duration_minutes' | 'price'>

export async function createAppointment(input: AppointmentInput): Promise<Appointment> {
  const row: AppointmentWrite = {
    client_id: input.clientId,
    service_id: input.serviceId,
    start_at: input.startAt,
    notes: input.notes,
  }
  const rows = unwrap(
    await supabase
      .from('appointments')
      .insert(row as TablesInsert<'appointments'>)
      .select(),
  )
  return toAppointment(oneRow(rows))
}

export async function updateAppointment(id: string, input: AppointmentInput): Promise<Appointment> {
  const rows = unwrap(
    await supabase
      .from('appointments')
      .update({
        client_id: input.clientId,
        service_id: input.serviceId,
        start_at: input.startAt,
        notes: input.notes,
      })
      .eq('id', id)
      .select(),
  )
  return toAppointment(oneRow(rows))
}

export async function cancelAppointment(id: string, reason: string): Promise<Appointment> {
  const rows = unwrap(
    await supabase
      .from('appointments')
      .update({ status: 'cancelled', cancel_reason: reason })
      .eq('id', id)
      .select(),
  )
  return toAppointment(oneRow(rows))
}

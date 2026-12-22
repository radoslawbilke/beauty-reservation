import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'
import type { Client, ClientInput } from '@/types/domain'
import { oneRow, unwrap } from './helpers'

const toClient = (r: Tables<'clients'>): Client => ({
  id: r.id,
  firstName: r.first_name,
  lastName: r.last_name,
  phone: r.phone,
  email: r.email,
  notes: r.notes,
  createdAt: r.created_at,
})
const fromClientInput = (c: ClientInput) => ({
  first_name: c.firstName,
  last_name: c.lastName,
  phone: c.phone,
  email: c.email,
  notes: c.notes,
})

export interface ClientListItem extends Client {
  lastVisit: string | null
  nextVisit: string | null
  hasQuestionnaire: boolean
}

export async function listClients(): Promise<ClientListItem[]> {
  // jedno zapytanie: klienci + terminy ich wizyt + czy mają wywiad (osadzanie relacji w PostgREST)
  const rows = unwrap(
    await supabase
      .from('clients')
      .select('*, appointments(start_at, status), health_questionnaires(client_id)'),
  )
  const now = Date.now()
  return rows
    .map(({ appointments, health_questionnaires, ...c }) => {
      const visits = appointments
        .filter((a) => a.status === 'booked')
        .map((a) => a.start_at)
        .sort()
      return {
        ...toClient(c),
        lastVisit: visits.filter((v) => new Date(v).getTime() < now).at(-1) ?? null,
        nextVisit: visits.find((v) => new Date(v).getTime() >= now) ?? null,
        hasQuestionnaire: !!health_questionnaires,
      }
    })
    .sort((a, b) =>
      `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'pl'),
    )
}

export async function getClient(id: string): Promise<Client | null> {
  const row = unwrap(await supabase.from('clients').select('*').eq('id', id).maybeSingle())
  return row ? toClient(row) : null
}

export async function createClient(input: ClientInput): Promise<Client> {
  const rows = unwrap(await supabase.from('clients').insert(fromClientInput(input)).select())
  return toClient(oneRow(rows))
}

export async function updateClient(id: string, input: ClientInput): Promise<Client> {
  const rows = unwrap(
    await supabase.from('clients').update(fromClientInput(input)).eq('id', id).select(),
  )
  return toClient(oneRow(rows))
}

/** Tylko admin (RLS) i tylko klient bez wizyt (FK restrict → client_has_appointments). */
export async function deleteClient(id: string): Promise<void> {
  const rows = unwrap(await supabase.from('clients').delete().eq('id', id).select('id'))
  oneRow(rows)
}

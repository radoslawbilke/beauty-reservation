// Warstwa danych: jedyne miejsce, które rozmawia z Supabase. Widoki wołają tylko te funkcje
// i dostają typy domenowe (camelCase) albo ApiError z kodem domenowym.
//
// Reguły biznesowe pilnuje baza (constraint, trigger appointments_before_write, RLS), więc tu
// nie ma walidacji terminów ani uprawnień: jest tylko mapowanie danych i błędów.
import { supabase } from '@/lib/supabase'
import type { PostgrestError } from '@supabase/supabase-js'
import type { Tables, TablesInsert } from '@/types/database'
import type {
  Appointment,
  AppointmentInput,
  Client,
  ClientInput,
  NewUserInput,
  Profile,
  Questionnaire,
  QuestionnaireInput,
  Role,
  Service,
  ServiceInput,
  StaffAccount,
  WorkingHours,
} from '@/types/domain'
import { ApiError } from '@/utils/errors'
import { fromAuth, fromFunction, fromPostgrest } from './errors'

// ---------- mapowanie wierszy z bazy (snake_case) na typy domenowe ----------

const toProfile = (r: Tables<'profiles'>): Profile => ({
  id: r.id,
  fullName: r.full_name,
  role: r.role,
  isActive: r.is_active,
})

const toService = (r: Tables<'services'>): Service => ({
  id: r.id,
  name: r.name,
  durationMinutes: r.duration_minutes,
  price: Number(r.price),
  isActive: r.is_active,
})

// Postgres zwraca czas jako „09:00:00”, front używa „09:00”
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null)
const toWorkingHours = (r: Tables<'working_hours'>): WorkingHours => ({
  weekday: r.weekday,
  opensAt: hhmm(r.opens_at),
  closesAt: hhmm(r.closes_at),
})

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

const toQuestionnaire = (r: Tables<'health_questionnaires'>): Questionnaire => ({
  clientId: r.client_id,
  hasAllergies: r.has_allergies,
  allergiesDetails: r.allergies_details,
  takesMedication: r.takes_medication,
  medicationDetails: r.medication_details,
  hasChronicDisease: r.has_chronic_disease,
  chronicDiseaseDetails: r.chronic_disease_details,
  pregnancy: r.pregnancy,
  pregnancyDetails: r.pregnancy_details,
  hasSkinIssues: r.has_skin_issues,
  skinIssuesDetails: r.skin_issues_details,
  additionalInfo: r.additional_info,
  updatedAt: r.updated_at,
  updatedBy: r.updated_by,
})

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

/** Wynik zapytania albo ApiError. */
function unwrap<T>(res: { data: T | null; error: PostgrestError | null }): T {
  if (res.error) throw fromPostgrest(res.error)
  return res.data as T
}

/**
 * UPDATE/DELETE, którego RLS nie przepuściło, nie zwraca błędu, tylko zmienia 0 wierszy.
 * Traktujemy to jako brak uprawnień (albo rekord, który w międzyczasie zniknął).
 */
function oneRow<T>(rows: T[]): T {
  const row = rows[0]
  if (!row) throw new ApiError('forbidden')
  return row
}

// ---------- sesja ----------

export async function getSessionUser(): Promise<Profile | null> {
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) return null
  // profil nieaktywnego konta jest niewidoczny (RLS: is_staff() sprawdza is_active)
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (!profile?.is_active) {
    await supabase.auth.signOut()
    return null
  }
  return toProfile(profile)
}

export async function signIn(email: string, password: string): Promise<Profile> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw fromAuth(error)
  const profile = await getSessionUser()
  if (!profile) throw new ApiError('invalid_credentials')
  return profile
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}

/**
 * Sesja skończyła się poza aplikacją: wylogowanie w innej karcie albo nieudane odświeżenie
 * tokenu (np. konto zablokowane). Zwraca funkcję wypisującą.
 */
export function onSignedOut(callback: () => void): () => void {
  // bez await i zapytań w środku: supabase-js trzyma tu blokadę sesji
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') callback()
  })
  return () => data.subscription.unsubscribe()
}

// ---------- usługi ----------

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

// ---------- godziny pracy ----------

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

// ---------- klienci ----------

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

// ---------- wywiad ----------

export async function getQuestionnaire(clientId: string): Promise<Questionnaire | null> {
  const row = unwrap(
    await supabase
      .from('health_questionnaires')
      .select('*')
      .eq('client_id', clientId)
      .maybeSingle(),
  )
  return row ? toQuestionnaire(row) : null
}

export async function saveQuestionnaire(
  clientId: string,
  q: QuestionnaireInput,
): Promise<Questionnaire> {
  // updated_at i updated_by ustawia trigger na podstawie sesji
  const rows = unwrap(
    await supabase
      .from('health_questionnaires')
      .upsert(
        {
          client_id: clientId,
          has_allergies: q.hasAllergies,
          allergies_details: q.allergiesDetails,
          takes_medication: q.takesMedication,
          medication_details: q.medicationDetails,
          has_chronic_disease: q.hasChronicDisease,
          chronic_disease_details: q.chronicDiseaseDetails,
          pregnancy: q.pregnancy,
          pregnancy_details: q.pregnancyDetails,
          has_skin_issues: q.hasSkinIssues,
          skin_issues_details: q.skinIssuesDetails,
          additional_info: q.additionalInfo.trim(),
        },
        { onConflict: 'client_id' },
      )
      .select(),
  )
  return toQuestionnaire(oneRow(rows))
}

// ---------- wizyty ----------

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

// ---------- pracownicy ----------

/** Imiona i role personelu (np. „kto utworzył wizytę”): widzi każdy pracownik. */
export async function listProfiles(): Promise<Profile[]> {
  const rows = unwrap(await supabase.from('profiles').select('*'))
  return rows.map(toProfile).sort((a, b) => a.fullName.localeCompare(b.fullName, 'pl'))
}

// Konta (e-mail, logowanie, zakładanie, role, usuwanie) wymagają klucza service_role, więc idą przez
// Edge Function admin-users. Ona sprawdza, czy wywołujący to aktywny admin.

async function adminUsers<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: object,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('admin-users', { method, body })
  if (error) throw await fromFunction(error)
  return data as T
}

export interface AccountListItem extends StaffAccount {
  /** zapisane przy wizycie albo wywiadzie, więc nie da się go usunąć */
  hasHistory: boolean
}

export const listAccounts = () => adminUsers<AccountListItem[]>('GET')

export const createUser = (input: NewUserInput) => adminUsers<StaffAccount>('POST', input)

export const updateUser = (id: string, patch: { role?: Role; isActive?: boolean }) =>
  adminUsers<StaffAccount>('PATCH', { id, ...patch })

/** Tylko konto bez historii (account_in_use) i nie własne (last_admin). */
export const deleteUser = (id: string) => adminUsers<{ id: string }>('DELETE', { id })

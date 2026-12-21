// Warstwa danych. Na razie implementacja w pamięci (mock) z tymi samymi regułami, które później
// wymusi baza (constraint, trigger, RLS). Widoki korzystają tylko z tych funkcji, więc podmiana
// na Supabase nie zmieni komponentów.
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
  WorkingHours,
} from '@/types/domain'
import { addMinutes, minutesOfDay, timeToMinutes, weekday } from '@/utils/dates'
import { ApiError } from '@/utils/errors'
import { createSeed, DEMO_PASSWORD, type MockDb } from './mockData'

const STORAGE_KEY = 'beauty-reservation:mock-db:v1'
const SESSION_KEY = 'beauty-reservation:session'

function load(): MockDb {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw) {
    try {
      return JSON.parse(raw) as MockDb
    } catch {
      /* uszkodzone dane: zaczynamy od nowa */
    }
  }
  return createSeed()
}

const db: MockDb = load()
const persist = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
persist()

const clone = <T>(v: T): T => structuredClone(v)
const delay = () => new Promise((r) => setTimeout(r, 120))
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`
const nowIso = () => new Date().toISOString()

// ---------- sesja ----------

let sessionUserId: string | null = sessionStorage.getItem(SESSION_KEY)

function me(): Profile {
  const p = db.profiles.find((x) => x.id === sessionUserId && x.isActive)
  if (!p) throw new ApiError('forbidden')
  return p
}
function requireAdmin(): Profile {
  const p = me()
  if (p.role !== 'admin') throw new ApiError('forbidden')
  return p
}

export async function getSessionUser(): Promise<Profile | null> {
  const p = db.profiles.find((x) => x.id === sessionUserId && x.isActive)
  return p ? clone(p) : null
}

export async function signIn(email: string, password: string): Promise<Profile> {
  await delay()
  const p = db.profiles.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
  // ten sam komunikat dla złego e-maila, hasła i konta nieaktywnego (nie zdradzamy, czy konto istnieje)
  if (!p || !p.isActive || password !== DEMO_PASSWORD) throw new ApiError('invalid_credentials')
  p.lastSignInAt = nowIso()
  persist()
  sessionUserId = p.id
  sessionStorage.setItem(SESSION_KEY, p.id)
  return clone(p)
}

export async function signOut(): Promise<void> {
  sessionUserId = null
  sessionStorage.removeItem(SESSION_KEY)
}

// ---------- usługi ----------

export async function listServices(): Promise<Service[]> {
  me()
  return clone([...db.services].sort((a, b) => a.name.localeCompare(b.name, 'pl')))
}

export async function createService(input: ServiceInput): Promise<Service> {
  await delay()
  requireAdmin()
  const s: Service = { id: uid('s'), ...input }
  db.services.push(s)
  persist()
  return clone(s)
}

export async function updateService(id: string, input: ServiceInput): Promise<Service> {
  await delay()
  requireAdmin()
  const s = db.services.find((x) => x.id === id)
  if (!s) throw new ApiError('unknown')
  Object.assign(s, input)
  persist()
  return clone(s)
}

// ---------- godziny pracy ----------

export async function listWorkingHours(): Promise<WorkingHours[]> {
  me()
  return clone([...db.hours].sort((a, b) => a.weekday - b.weekday))
}

export async function saveWorkingHours(hours: WorkingHours[]): Promise<WorkingHours[]> {
  await delay()
  requireAdmin()
  db.hours = clone(hours)
  persist()
  return listWorkingHours()
}

// ---------- klienci ----------

export interface ClientListItem extends Client {
  lastVisit: string | null
  nextVisit: string | null
  hasQuestionnaire: boolean
}

export async function listClients(): Promise<ClientListItem[]> {
  await delay()
  me()
  const now = Date.now()
  return db.clients
    .map((c) => {
      const visits = db.appointments
        .filter((a) => a.clientId === c.id && a.status === 'booked')
        .map((a) => a.startAt)
        .sort()
      return {
        ...clone(c),
        lastVisit: visits.filter((v) => new Date(v).getTime() < now).at(-1) ?? null,
        nextVisit: visits.find((v) => new Date(v).getTime() >= now) ?? null,
        hasQuestionnaire: db.questionnaires.some((q) => q.clientId === c.id),
      }
    })
    .sort((a, b) =>
      `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'pl'),
    )
}

export async function getClient(id: string): Promise<Client | null> {
  me()
  const c = db.clients.find((x) => x.id === id)
  return c ? clone(c) : null
}

export async function createClient(input: ClientInput): Promise<Client> {
  await delay()
  me()
  const c: Client = { id: uid('c'), ...input, createdAt: nowIso() }
  db.clients.push(c)
  persist()
  return clone(c)
}

export async function updateClient(id: string, input: ClientInput): Promise<Client> {
  await delay()
  me()
  const c = db.clients.find((x) => x.id === id)
  if (!c) throw new ApiError('unknown')
  Object.assign(c, input)
  persist()
  return clone(c)
}

export async function deleteClient(id: string): Promise<void> {
  await delay()
  requireAdmin()
  // on delete restrict na appointments.client_id
  if (db.appointments.some((a) => a.clientId === id)) throw new ApiError('client_has_appointments')
  db.clients = db.clients.filter((c) => c.id !== id)
  // on delete cascade na health_questionnaires
  db.questionnaires = db.questionnaires.filter((q) => q.clientId !== id)
  persist()
}

export async function getQuestionnaire(clientId: string): Promise<Questionnaire | null> {
  me()
  const q = db.questionnaires.find((x) => x.clientId === clientId)
  return q ? clone(q) : null
}

export async function saveQuestionnaire(
  clientId: string,
  input: QuestionnaireInput,
): Promise<Questionnaire> {
  await delay()
  const user = me()
  const q: Questionnaire = {
    ...input,
    additionalInfo: input.additionalInfo.trim().slice(0, 2000),
    clientId,
    updatedAt: nowIso(),
    updatedBy: user.id,
  }
  db.questionnaires = [...db.questionnaires.filter((x) => x.clientId !== clientId), q]
  persist()
  return clone(q)
}

// ---------- wizyty ----------

export async function listAppointments(from: Date, to: Date): Promise<Appointment[]> {
  await delay()
  me()
  return clone(
    db.appointments
      .filter((a) => new Date(a.startAt) < to && new Date(a.endAt) > from)
      .sort((a, b) => a.startAt.localeCompare(b.startAt)),
  )
}

export async function listClientAppointments(clientId: string): Promise<Appointment[]> {
  me()
  return clone(
    db.appointments
      .filter((a) => a.clientId === clientId)
      .sort((a, b) => b.startAt.localeCompare(a.startAt)),
  )
}

export async function getAppointment(id: string): Promise<Appointment | null> {
  me()
  const a = db.appointments.find((x) => x.id === id)
  return a ? clone(a) : null
}

/** Odpowiednik triggera appointments_before_write + exclusion constraint. */
function validateBooking(start: Date, durationMinutes: number, ignoreId?: string): Date {
  const end = addMinutes(start, durationMinutes)
  if (start.getTime() < Date.now()) throw new ApiError('in_past')
  const wh = db.hours.find((h) => h.weekday === weekday(start))
  if (
    !wh?.opensAt ||
    !wh.closesAt ||
    end.toDateString() !== start.toDateString() ||
    minutesOfDay(start) < timeToMinutes(wh.opensAt) ||
    minutesOfDay(end) > timeToMinutes(wh.closesAt)
  ) {
    throw new ApiError('outside_hours')
  }
  const clash = db.appointments.some(
    (a) =>
      a.id !== ignoreId &&
      a.status === 'booked' &&
      start < new Date(a.endAt) &&
      end > new Date(a.startAt),
  )
  if (clash) throw new ApiError('slot_taken')
  return end
}

export async function createAppointment(input: AppointmentInput): Promise<Appointment> {
  await delay()
  const user = me()
  const svc = db.services.find((s) => s.id === input.serviceId)
  if (!svc) throw new ApiError('unknown')
  const start = new Date(input.startAt)
  const end = validateBooking(start, svc.durationMinutes)
  const ts = nowIso()
  const a: Appointment = {
    id: uid('a'),
    clientId: input.clientId,
    serviceId: svc.id,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    durationMinutes: svc.durationMinutes,
    price: svc.price,
    status: 'booked',
    cancelReason: '',
    notes: input.notes,
    createdAt: ts,
    createdBy: user.id,
    updatedAt: ts,
    updatedBy: user.id,
  }
  db.appointments.push(a)
  persist()
  return clone(a)
}

export async function updateAppointment(id: string, input: AppointmentInput): Promise<Appointment> {
  await delay()
  const user = me()
  const a = db.appointments.find((x) => x.id === id)
  if (!a) throw new ApiError('unknown')
  if (a.status === 'cancelled') throw new ApiError('cancelled_locked')

  const serviceChanged = a.serviceId !== input.serviceId
  const svc = db.services.find((s) => s.id === input.serviceId)
  if (!svc) throw new ApiError('unknown')
  const duration = serviceChanged ? svc.durationMinutes : a.durationMinutes
  const start = new Date(input.startAt)
  const timeChanged = start.toISOString() !== a.startAt || serviceChanged
  const end = timeChanged ? validateBooking(start, duration, a.id) : new Date(a.endAt)

  Object.assign(a, {
    clientId: input.clientId,
    serviceId: svc.id,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    durationMinutes: duration,
    price: serviceChanged ? svc.price : a.price,
    notes: input.notes,
    updatedAt: nowIso(),
    updatedBy: user.id,
  })
  persist()
  return clone(a)
}

export async function cancelAppointment(id: string, reason: string): Promise<Appointment> {
  await delay()
  const user = me()
  const a = db.appointments.find((x) => x.id === id)
  if (!a) throw new ApiError('unknown')
  if (a.status === 'cancelled') throw new ApiError('cancelled_locked')
  Object.assign(a, {
    status: 'cancelled',
    cancelReason: reason,
    updatedAt: nowIso(),
    updatedBy: user.id,
  })
  persist()
  return clone(a)
}

// ---------- konta pracowników (docelowo Edge Function admin-users) ----------

/** Każdy pracownik widzi imiona i role (np. kto utworzył wizytę); zmieniać może tylko admin. */
export async function listProfiles(): Promise<Profile[]> {
  me()
  return clone([...db.profiles].sort((a, b) => a.fullName.localeCompare(b.fullName, 'pl')))
}

export async function createUser(input: NewUserInput): Promise<Profile> {
  await delay()
  requireAdmin()
  const email = input.email.trim().toLowerCase()
  if (db.profiles.some((p) => p.email.toLowerCase() === email)) throw new ApiError('email_taken')
  const p: Profile = {
    id: uid('u'),
    fullName: input.fullName,
    email,
    role: input.role,
    isActive: true,
    lastSignInAt: null,
  }
  db.profiles.push(p)
  persist()
  return clone(p)
}

export async function updateUser(
  id: string,
  patch: { role?: Role; isActive?: boolean },
): Promise<Profile> {
  await delay()
  const admin = requireAdmin()
  const p = db.profiles.find((x) => x.id === id)
  if (!p) throw new ApiError('unknown')
  if (id === admin.id && (patch.role === 'employee' || patch.isActive === false))
    throw new ApiError('last_admin')
  Object.assign(p, patch)
  persist()
  return clone(p)
}

/** Przywraca dane demo (przydatne przy klikaniu po aplikacji). */
export function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY)
  location.reload()
}

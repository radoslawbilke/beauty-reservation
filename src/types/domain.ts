// Model domenowy frontu. Odpowiada tabelom z docs/02-architecture.md (camelCase zamiast snake_case).

export type Role = 'admin' | 'employee'

/** Profil pracownika (tabela profiles): widzi go każdy pracownik, np. „kto utworzył wizytę”. */
export interface Profile {
  id: string
  fullName: string
  role: Role
  isActive: boolean
}

/** Konto z danymi z Supabase Auth (e-mail, logowanie): tylko dla admina, przez Edge Function. */
export interface StaffAccount extends Profile {
  email: string
  lastSignInAt: string | null
}

export interface Service {
  id: string
  name: string
  durationMinutes: number
  price: number
  isActive: boolean
}

/** weekday: 1 = poniedziałek … 7 = niedziela; opensAt/closesAt = null → zamknięte */
export interface WorkingHours {
  weekday: number
  opensAt: string | null
  closesAt: string | null
}

export interface Client {
  id: string
  firstName: string
  lastName: string
  phone: string
  email: string
  notes: string
  createdAt: string
}

export type Pregnancy = 'yes' | 'no' | 'na'

export interface Questionnaire {
  clientId: string
  hasAllergies: boolean
  allergiesDetails: string
  takesMedication: boolean
  medicationDetails: string
  hasChronicDisease: boolean
  chronicDiseaseDetails: string
  pregnancy: Pregnancy
  pregnancyDetails: string
  hasSkinIssues: boolean
  skinIssuesDetails: string
  /** Informacje spoza pięciu pytań, np. przebyte zabiegi, przeciwwskazania. */
  additionalInfo: string
  updatedAt: string
  updatedBy: string | null
}

export type AppointmentStatus = 'booked' | 'cancelled'

export interface Appointment {
  id: string
  clientId: string
  serviceId: string
  startAt: string
  endAt: string
  /** kopia z usługi w chwili rezerwacji */
  durationMinutes: number
  /** kopia z usługi w chwili rezerwacji */
  price: number
  status: AppointmentStatus
  cancelReason: string
  notes: string
  createdAt: string
  createdBy: string | null
  updatedAt: string
  updatedBy: string | null
}

export interface AppointmentInput {
  clientId: string
  serviceId: string
  startAt: string
  notes: string
}

export type ClientInput = Pick<Client, 'firstName' | 'lastName' | 'phone' | 'email' | 'notes'>
export type ServiceInput = Omit<Service, 'id'>
export type QuestionnaireInput = Omit<Questionnaire, 'clientId' | 'updatedAt' | 'updatedBy'>

export interface NewUserInput {
  email: string
  fullName: string
  role: Role
  password: string
}

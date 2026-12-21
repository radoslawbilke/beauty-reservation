// Fikcyjne dane demo. Wizyty liczone względem bieżącego tygodnia, żeby kalendarz zawsze coś pokazywał.
import type {
  Appointment,
  Client,
  Profile,
  Questionnaire,
  Service,
  WorkingHours,
} from '@/types/domain'
import { addMinutes, atTime, addDays, startOfWeek } from '@/utils/dates'

export interface MockDb {
  profiles: Profile[]
  services: Service[]
  hours: WorkingHours[]
  clients: Client[]
  questionnaires: Questionnaire[]
  appointments: Appointment[]
}

/** Hasło wszystkich kont demo w trybie mock. */
export const DEMO_PASSWORD = 'demo1234'

export function createSeed(now = new Date()): MockDb {
  const ADMIN = 'u-admin'
  const EMP = 'u-emp'
  const profiles: Profile[] = [
    {
      id: ADMIN,
      fullName: 'Ewa Malinowska',
      email: 'admin@demo.local',
      role: 'admin',
      isActive: true,
      lastSignInAt: null,
    },
    {
      id: EMP,
      fullName: 'Anna Kowalska',
      email: 'pracownik@demo.local',
      role: 'employee',
      isActive: true,
      lastSignInAt: null,
    },
  ]

  const services: Service[] = [
    { id: 's1', name: 'Manicure hybrydowy', durationMinutes: 60, price: 120, isActive: true },
    { id: 's2', name: 'Oczyszczanie wodorowe', durationMinutes: 90, price: 220, isActive: true },
    { id: 's3', name: 'Laminacja rzęs', durationMinutes: 60, price: 160, isActive: true },
    { id: 's4', name: 'Henna brwi', durationMinutes: 45, price: 70, isActive: true },
    { id: 's5', name: 'Mezoterapia mikroigłowa', durationMinutes: 120, price: 380, isActive: true },
    { id: 's6', name: 'Zabieg nawilżający', durationMinutes: 90, price: 250, isActive: true },
    { id: 's7', name: 'Depilacja woskiem', durationMinutes: 30, price: 90, isActive: false },
  ]

  const hours: WorkingHours[] = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    opensAt: weekday <= 6 ? '09:00' : null,
    closesAt: weekday <= 5 ? '18:00' : weekday === 6 ? '14:00' : null,
  }))

  const names: [string, string, string, string][] = [
    ['Marta', 'Wiśniewska', '600 100 200', 'marta.w@example.com'],
    ['Natalia', 'Dąbrowska', '601 222 333', ''],
    ['Karolina', 'Mazur', '', 'k.mazur@example.com'],
    ['Agnieszka', 'Wójcik', '602 444 555', 'a.wojcik@example.com'],
    ['Iwona', 'Kaczmarek', '603 666 777', 'iwona.k@example.com'],
    ['Julia', 'Zielińska', '604 888 999', 'j.zielinska@example.com'],
    ['Ola', 'Lis', '605 101 202', ''],
    ['Paulina', 'Nowak', '606 303 404', 'paulina.nowak@example.com'],
    ['Magdalena', 'Krawczyk', '607 505 606', 'm.krawczyk@example.com'],
    ['Zofia', 'Pawlak', '', 'zofia.pawlak@example.com'],
    ['Weronika', 'Michalska', '608 707 808', 'weronika.m@example.com'],
    ['Joanna', 'Grabowska', '609 909 010', ''],
  ]
  const created = addDays(now, -120).toISOString()
  const clients: Client[] = names.map(([firstName, lastName, phone, email], i) => ({
    id: `c${i + 1}`,
    firstName,
    lastName,
    phone,
    email,
    notes: i === 0 ? 'Woli terminy przed południem. Skóra wrażliwa.' : '',
    createdAt: created,
  }))

  const blank = {
    hasAllergies: false,
    allergiesDetails: '',
    takesMedication: false,
    medicationDetails: '',
    hasChronicDisease: false,
    chronicDiseaseDetails: '',
    pregnancy: 'no' as const,
    pregnancyDetails: '',
    hasSkinIssues: false,
    skinIssuesDetails: '',
    additionalInfo: '',
  }
  const questionnaires: Questionnaire[] = clients
    .filter((c) => c.id !== 'c3' && c.id !== 'c12')
    .map((c) => ({
      ...blank,
      clientId: c.id,
      updatedAt: addDays(now, -30).toISOString(),
      updatedBy: EMP,
    }))
  const marta = questionnaires.find((q) => q.clientId === 'c1')
  if (marta) {
    Object.assign(marta, {
      hasAllergies: true,
      allergiesDetails: 'Uczulenie na lateks i kwas salicylowy.',
      hasSkinIssues: true,
      skinIssuesDetails: 'Drobne zaczerwienienia na policzkach (trądzik różowaty).',
      additionalInfo:
        'Woli zabiegi bez intensywnych zapachów. Ostatni peeling chemiczny w październiku.',
    })
  }

  // [dzień względem poniedziałku bieżącego tygodnia, godzina, usługa, klient, anulowana?]
  const plan: [number, string, string, string, string?][] = [
    [-42, '10:00', 's3', 'c1'],
    [-28, '15:00', 's6', 'c1', 'choroba'],
    [-14, '09:00', 's1', 'c1'],
    [-21, '11:00', 's2', 'c5'],
    [-10, '12:00', 's4', 'c6'],
    [-7, '10:00', 's1', 'c2'],
    [0, '09:00', 's1', 'c8'],
    [0, '10:30', 's2', 'c1'],
    [0, '14:00', 's4', 'c9'],
    [1, '09:30', 's6', 'c2'],
    [1, '12:00', 's1', 'c10'],
    [1, '15:00', 's6', 'c3'],
    [2, '10:00', 's3', 'c11'],
    [2, '13:00', 's4', 'c12'],
    [2, '16:00', 's1', 'c4', 'klientka przełożyła'],
    [3, '09:00', 's5', 'c4'],
    [3, '16:00', 's1', 'c6'],
    [4, '11:00', 's2', 'c5'],
    [4, '14:30', 's3', 'c8'],
    [5, '09:00', 's3', 'c7'],
    [5, '11:00', 's4', 'c9'],
    [7, '10:30', 's2', 'c1'],
    [8, '12:00', 's1', 'c2'],
    [9, '09:00', 's5', 'c10'],
    [11, '15:00', 's6', 'c11'],
  ]
  const monday = startOfWeek(now)
  const appointments: Appointment[] = plan.map(
    ([offset, time, serviceId, clientId, cancelReason], i) => {
      const svc = services.find((s) => s.id === serviceId)!
      const start = atTime(addDays(monday, offset), time)
      const createdAt = addDays(start, -10).toISOString()
      return {
        id: `a${i + 1}`,
        clientId,
        serviceId,
        startAt: start.toISOString(),
        endAt: addMinutes(start, svc.durationMinutes).toISOString(),
        durationMinutes: svc.durationMinutes,
        price: svc.price,
        status: cancelReason ? 'cancelled' : 'booked',
        cancelReason: cancelReason ?? '',
        notes: clientId === 'c1' && offset === 0 ? 'Skóra wrażliwa, bez kwasów.' : '',
        createdAt,
        createdBy: EMP,
        updatedAt: createdAt,
        updatedBy: i % 3 === 0 ? ADMIN : EMP,
      }
    },
  )

  return { profiles, services, hours, clients, questionnaires, appointments }
}

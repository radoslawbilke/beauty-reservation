// Błędy domenowe. Warstwa src/api zamienia na nie błędy Supabase (src/api/errors.ts),
// więc widoki znają tylko te kody i komunikaty po polsku.

export type ApiErrorCode =
  | 'slot_taken'
  | 'outside_hours'
  | 'in_past'
  | 'service_inactive'
  | 'service_name_taken'
  | 'service_in_use'
  | 'cancelled_locked'
  | 'past_locked'
  | 'invalid_start'
  | 'client_has_appointments'
  | 'invalid_credentials'
  | 'email_taken'
  | 'last_admin'
  | 'account_in_use'
  | 'forbidden'
  | 'unknown'

const MESSAGES: Record<ApiErrorCode, string> = {
  slot_taken:
    'Termin jest już zajęty: ktoś zarezerwował go przed chwilą. Odświeżyliśmy listę wolnych godzin.',
  outside_hours: 'Wizyta musi się mieścić w godzinach pracy gabinetu.',
  in_past: 'Nie można umówić wizyty w przeszłości.',
  service_inactive: 'Ta usługa jest wyłączona i nie można jej już wybrać.',
  service_name_taken: 'Usługa o tej nazwie już istnieje.',
  service_in_use:
    'Nie można usunąć usługi, która ma wizyty (także anulowane). Możesz ją wyłączyć w edycji.',
  cancelled_locked: 'Anulowanej wizyty nie można edytować.',
  past_locked: 'Wizyty, która już się odbyła, nie można zmienić ani anulować.',
  invalid_start: 'Wizyta musi się zaczynać o pełnym kwadransie (np. 10:00, 10:15).',
  client_has_appointments: 'Nie można usunąć klienta, który ma wizyty (także anulowane).',
  invalid_credentials: 'Nieprawidłowy e-mail lub hasło.',
  email_taken: 'Konto z tym adresem e-mail już istnieje.',
  last_admin:
    'Nie możesz odebrać sobie roli administratora ani dezaktywować lub usunąć własnego konta.',
  account_in_use:
    'Nie można usunąć konta, które jest zapisane w historii wizyt lub wywiadów. Możesz je dezaktywować.',
  forbidden: 'Brak uprawnień do tej operacji.',
  unknown: 'Coś poszło nie tak. Spróbuj ponownie.',
}

export class ApiError extends Error {
  constructor(public code: ApiErrorCode) {
    super(MESSAGES[code])
    this.name = 'ApiError'
  }
}

export const isApiErrorCode = (v: unknown): v is ApiErrorCode =>
  typeof v === 'string' && v in MESSAGES

export function errorMessage(e: unknown): string {
  return e instanceof ApiError ? e.message : MESSAGES.unknown
}

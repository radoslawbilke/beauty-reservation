// Błędy domenowe. Po podpięciu Supabase mapujemy na nie kody Postgresa
// (23P01 = exclusion violation, P0001 = wyjątek z triggera, 23503 = FK restrict).

export type ApiErrorCode =
  | 'slot_taken'
  | 'outside_hours'
  | 'in_past'
  | 'cancelled_locked'
  | 'client_has_appointments'
  | 'invalid_credentials'
  | 'email_taken'
  | 'last_admin'
  | 'forbidden'
  | 'unknown'

const MESSAGES: Record<ApiErrorCode, string> = {
  slot_taken:
    'Termin jest już zajęty: ktoś zarezerwował go przed chwilą. Odświeżyliśmy listę wolnych godzin.',
  outside_hours: 'Wizyta musi się mieścić w godzinach pracy gabinetu.',
  in_past: 'Nie można umówić wizyty w przeszłości.',
  cancelled_locked: 'Anulowanej wizyty nie można edytować.',
  client_has_appointments: 'Nie można usunąć klienta, który ma wizyty (także anulowane).',
  invalid_credentials: 'Nieprawidłowy e-mail lub hasło.',
  email_taken: 'Konto z tym adresem e-mail już istnieje.',
  last_admin: 'Nie możesz odebrać sobie roli administratora ani dezaktywować własnego konta.',
  forbidden: 'Brak uprawnień do tej operacji.',
  unknown: 'Coś poszło nie tak. Spróbuj ponownie.',
}

export class ApiError extends Error {
  constructor(public code: ApiErrorCode) {
    super(MESSAGES[code])
    this.name = 'ApiError'
  }
}

export function errorMessage(e: unknown): string {
  return e instanceof ApiError ? e.message : MESSAGES.unknown
}

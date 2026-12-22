import { FunctionsHttpError, type AuthError, type PostgrestError } from '@supabase/supabase-js'
import { ApiError, isApiErrorCode } from '@/utils/errors'

/**
 * Błąd z bazy (PostgREST) → ApiError z kodem domenowym.
 * - 23P01 exclusion violation: constraint appointments_no_overlap (termin zajęty)
 * - P0001 wyjątek z triggera: kod domenowy w treści (in_past, outside_hours, …)
 * - 23503 FK restrict: klient albo usługa z wizytami
 * - 23505 unique: nazwa usługi
 * - 42501 / PGRST301: brak uprawnień albo wygasła sesja
 */
export function fromPostgrest(error: PostgrestError): ApiError {
  switch (error.code) {
    case '23P01':
      return new ApiError('slot_taken')
    case 'P0001':
      return new ApiError(isApiErrorCode(error.message) ? error.message : 'unknown')
    case '23503':
      return new ApiError(
        error.message.includes('appointments_service_id_fkey')
          ? 'service_in_use'
          : 'client_has_appointments',
      )
    case '23505':
      return new ApiError(
        error.message.includes('services_name_unique') ? 'service_name_taken' : 'unknown',
      )
    case '42501':
    case 'PGRST301':
    case 'PGRST303':
      return new ApiError('forbidden')
    default:
      console.error(error)
      return new ApiError('unknown')
  }
}

export function fromAuth(error: AuthError): ApiError {
  // zły e-mail, złe hasło i konto zablokowane: ten sam komunikat (nie zdradzamy, czy konto istnieje)
  if (error.status === 400 || error.code === 'user_banned')
    return new ApiError('invalid_credentials')
  console.error(error)
  return new ApiError('unknown')
}

/** Edge Function admin-users zwraca { error: kod } z odpowiednim statusem HTTP. */
export async function fromFunction(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null)
    if (isApiErrorCode(body?.error)) return new ApiError(body.error)
    if (error.context.status === 401 || error.context.status === 403)
      return new ApiError('forbidden')
  }
  console.error(error)
  return new ApiError('unknown')
}

import type { PostgrestError } from '@supabase/supabase-js'
import { ApiError } from '@/utils/errors'
import { fromPostgrest } from './errors'

/** Wynik zapytania albo ApiError. */
export function unwrap<T>(res: { data: T | null; error: PostgrestError | null }): T {
  if (res.error) throw fromPostgrest(res.error)
  return res.data as T
}

/**
 * UPDATE/DELETE, którego RLS nie przepuściło, nie zwraca błędu, tylko zmienia 0 wierszy.
 * Traktujemy to jako brak uprawnień (albo rekord, który w międzyczasie zniknął).
 */
export function oneRow<T>(rows: T[]): T {
  const row = rows[0]
  if (!row) throw new ApiError('forbidden')
  return row
}

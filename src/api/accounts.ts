import { supabase } from '@/lib/supabase'
import type { NewUserInput, Role, StaffAccount } from '@/types/domain'
import { fromFunction } from './errors'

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

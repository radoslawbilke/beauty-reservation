import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/domain'
import { ApiError } from '@/utils/errors'
import { fromAuth } from './errors'
import { toProfile } from './profiles'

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

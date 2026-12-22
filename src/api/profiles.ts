import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'
import type { Profile } from '@/types/domain'
import { unwrap } from './helpers'

export const toProfile = (r: Tables<'profiles'>): Profile => ({
  id: r.id,
  fullName: r.full_name,
  role: r.role,
  isActive: r.is_active,
})

/** Imiona i role personelu (np. „kto utworzył wizytę”): widzi każdy pracownik. */
export async function listProfiles(): Promise<Profile[]> {
  const rows = unwrap(await supabase.from('profiles').select('*'))
  return rows.map(toProfile).sort((a, b) => a.fullName.localeCompare(b.fullName, 'pl'))
}

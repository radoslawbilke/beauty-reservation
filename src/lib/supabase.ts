import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !publishableKey) {
  throw new Error(
    'Brak VITE_SUPABASE_URL lub VITE_SUPABASE_PUBLISHABLE_KEY. Skopiuj .env.example do .env (patrz README).',
  )
}

// Klucz publishable jest publiczny z założenia: dostęp do danych chroni RLS w Postgresie.
// Klucz service_role/secret nigdy nie trafia do frontu (tylko Edge Function).
export const supabase = createClient(url, publishableKey)

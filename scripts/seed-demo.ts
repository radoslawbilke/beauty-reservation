// Konta demo i wizyty. Uruchamiane po `supabase db reset` (który wgrywa supabase/seed.sql):
//
//   npm run seed:demo                       lokalnie: adres i klucz z `supabase status`
//   SUPABASE_URL=… SUPABASE_SECRET_KEY=… npm run seed:demo   w chmurze
//
// Klucz sekretny (service_role) jest potrzebny tylko tutaj i w Edge Function. Nigdy nie trafia
// do frontendu ani do repozytorium.
import { execSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

const DEMO_PASSWORD = 'demo1234'
const ACCOUNTS = [
  { email: 'admin@demo.local', fullName: 'Ewa Malinowska', role: 'admin' },
  { email: 'pracownik@demo.local', fullName: 'Anna Kowalska', role: 'employee' },
] as const

function connection(): { url: string; key: string } {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (url && key) return { url, key }
  // lokalny Supabase: dane z CLI (to domyślne klucze deweloperskie, nie sekrety produkcyjne)
  const status = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8' }))
  return { url: status.API_URL, key: status.SECRET_KEY }
}

const { url, key } = connection()
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

async function ensureAccount(a: (typeof ACCOUNTS)[number]): Promise<string> {
  const { data: list, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) throw listError
  const existing = list.users.find((u) => u.email === a.email)
  if (existing) return existing.id
  // rola i imię w app_metadata: tylko service_role może je ustawić, a trigger
  // on_auth_user_created zakłada z nich profil
  const { data, error } = await supabase.auth.admin.createUser({
    email: a.email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    app_metadata: { full_name: a.fullName, role: a.role },
  })
  if (error) throw error
  return data.user.id
}

const [adminId, employeeId] = [
  await ensureAccount(ACCOUNTS[0]),
  await ensureAccount(ACCOUNTS[1]),
]
console.log(`Konta demo: ${ACCOUNTS.map((a) => a.email).join(', ')} (hasło: ${DEMO_PASSWORD})`)

const { count, error: countError } = await supabase
  .from('appointments')
  .select('id', { count: 'exact', head: true })
if (countError) throw countError

if (count) {
  console.log(`Wizyty już są (${count}), pomijam. Pełny reset: npm run db:reset`)
} else {
  const { data, error } = await supabase.rpc('seed_demo_appointments', {
    p_admin: adminId,
    p_employee: employeeId,
  })
  if (error) throw error
  console.log(`Dodano wizyt: ${data}`)
}

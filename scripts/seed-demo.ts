// Konta demo i wizyty. Uruchamiane po `supabase db reset` (który wgrywa supabase/seed.sql):
//
//   npm run seed:demo                       lokalnie: adres i klucz z `supabase status`
//   w chmurze: ten sam skrypt ze zmiennymi SUPABASE_URL, SUPABASE_SECRET_KEY,
//   DEMO_ADMIN_PASSWORD i DEMO_EMPLOYEE_PASSWORD (hasła demo trzymamy w .env.demo.local, poza Gitem)
//
// Klucz sekretny (service_role) jest potrzebny tylko tutaj i w Edge Function. Nigdy nie trafia
// do frontendu ani do repozytorium.
import { execSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

const LOCAL_PASSWORD = 'demo1234' // tylko lokalna baza

function connection(): { url: string; key: string } {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (url && key) return { url, key }
  if (url || key) throw new Error('Podaj obie zmienne: SUPABASE_URL i SUPABASE_SECRET_KEY')
  // lokalny Supabase: dane z CLI (to domyślne klucze deweloperskie, nie sekrety produkcyjne)
  const status = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8' }))
  return { url: status.API_URL, key: status.SECRET_KEY }
}

const { url, key } = connection()
const isLocal = ['127.0.0.1', 'localhost'].includes(new URL(url).hostname)

/** Hasło ze zmiennej środowiskowej. Domyślne działa tylko lokalnie, w chmurze jest wymagane własne. */
function password(name: string): string {
  const value = process.env[name] || (isLocal ? LOCAL_PASSWORD : '')
  if (!value) throw new Error(`Brak zmiennej ${name} (wymagana poza lokalnym Supabase)`)
  return value
}

const ACCOUNTS = [
  {
    email: 'admin@demo.local',
    fullName: 'Ewa Malinowska',
    role: 'admin',
    password: password('DEMO_ADMIN_PASSWORD'),
  },
  {
    email: 'pracownik@demo.local',
    fullName: 'Anna Kowalska',
    role: 'employee',
    password: password('DEMO_EMPLOYEE_PASSWORD'),
  },
] as const

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function ensureAccount(a: (typeof ACCOUNTS)[number]): Promise<string> {
  const { data: list, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) throw listError
  const existing = list.users.find((u) => u.email === a.email)
  if (existing) return existing.id
  // rola i imię w app_metadata: tylko service_role może je ustawić, a trigger
  // on_auth_user_created zakłada z nich profil
  const { data, error } = await supabase.auth.admin.createUser({
    email: a.email,
    password: a.password,
    email_confirm: true,
    app_metadata: { full_name: a.fullName, role: a.role },
  })
  if (error) throw error
  return data.user.id
}

const [adminId, employeeId] = [await ensureAccount(ACCOUNTS[0]), await ensureAccount(ACCOUNTS[1])]
console.log(`Konta demo: ${ACCOUNTS.map((a) => a.email).join(', ')}`)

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

// Edge Function admin-users: konta pracowników. Jedyne miejsce z kluczem service_role
// (Supabase wstrzykuje go jako zmienną środowiskową; nie ma go w repo ani we froncie).
//
//   GET    → lista kont (profil + e-mail i ostatnie logowanie z Auth + czy ma historię)
//   POST   { email, fullName, role, password } → nowe konto
//   PATCH  { id, role?, isActive? }             → zmiana roli albo (de)aktywacja
//   DELETE { id }                               → usunięcie konta bez historii
//
// Każde wywołanie: ważny JWT (sprawdza bramka Supabase i ponownie getUser) + aktywny admin.
// Błędy wracają jako { error: kod } z tymi samymi kodami co ApiError we froncie.
import { createClient, type User } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@4'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
const fail = (error: string, status: number) => json({ error }, status)

const Role = z.enum(['admin', 'employee'])
const NewUser = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  fullName: z.string().trim().min(2).max(100),
  role: Role,
  password: z.string().min(8).max(72),
})
const Patch = z
  .object({ id: z.uuid(), role: Role.optional(), isActive: z.boolean().optional() })
  .refine((p) => p.role !== undefined || p.isActive !== undefined)
const Removal = z.object({ id: z.uuid() })

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
)

type ProfileRow = { id: string; full_name: string; role: 'admin' | 'employee'; is_active: boolean }
type ProfileWithHistory = ProfileRow & {
  created: unknown[]
  updated: unknown[]
  questionnaires: unknown[]
}

const toAccount = (p: ProfileRow, u?: User) => ({
  id: p.id,
  fullName: p.full_name,
  role: p.role,
  isActive: p.is_active,
  email: u?.email ?? '',
  lastSignInAt: u?.last_sign_in_at ?? null,
})

/** Wywołujący: profil aktywnego admina, 401 bez ważnej sesji, 403 dla pozostałych. */
async function caller(req: Request): Promise<ProfileRow | 401 | 403> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return 401
  const { data } = await admin.auth.getUser(token)
  if (!data.user) return 401
  const { data: p } = await admin.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
  return p?.is_active && p.role === 'admin' ? p : 403
}

async function listAccounts() {
  const [{ data: profiles, error }, { data: auth, error: authError }] = await Promise.all([
    // osadzone relacje: po jednym wierszu wystarczy, żeby wiedzieć, czy konto ma historię
    admin
      .from('profiles')
      .select(
        '*, created:appointments!appointments_created_by_fkey(id), updated:appointments!appointments_updated_by_fkey(id), questionnaires:health_questionnaires!health_questionnaires_updated_by_fkey(client_id)',
      )
      .limit(1, { referencedTable: 'created' })
      .limit(1, { referencedTable: 'updated' })
      .limit(1, { referencedTable: 'questionnaires' }),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ])
  if (error || authError) throw error ?? authError
  const byId = new Map(auth.users.map((u) => [u.id, u]))
  return (profiles as ProfileWithHistory[])
    .map((p) => ({
      ...toAccount(p, byId.get(p.id)),
      hasHistory: p.created.length + p.updated.length + p.questionnaires.length > 0,
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pl'))
}

async function createAccount(body: unknown) {
  const input = NewUser.safeParse(body)
  if (!input.success) return fail('invalid_input', 400)
  const { email, fullName, role, password } = input.data
  // imię i rola w app_metadata: trigger handle_new_user zakłada z nich profil
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { full_name: fullName, role },
  })
  if (error) {
    if (error.code === 'email_exists' || error.status === 422) return fail('email_taken', 409)
    throw error
  }
  const { data: p, error: pError } = await admin
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single()
  if (pError) throw pError
  return json(toAccount(p, data.user), 201)
}

async function updateAccount(me: ProfileRow, body: unknown) {
  const input = Patch.safeParse(body)
  if (!input.success) return fail('invalid_input', 400)
  const { id, role, isActive } = input.data

  const { data: target } = await admin.from('profiles').select('*').eq('id', id).maybeSingle()
  if (!target) return fail('not_found', 404)

  // Admin nie odbiera sobie uprawnień (nie zamknie sobie drogi), a gabinet zawsze ma
  // przynajmniej jednego aktywnego admina.
  const losesAdmin = target.role === 'admin' && target.is_active &&
    (role === 'employee' || isActive === false)
  if (losesAdmin) {
    if (id === me.id) return fail('last_admin', 409)
    const { count } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin')
      .eq('is_active', true)
      .neq('id', id)
    if (!count) return fail('last_admin', 409)
  }

  const patch: Partial<ProfileRow> = {}
  if (role !== undefined) patch.role = role
  if (isActive !== undefined) patch.is_active = isActive
  const { data: updated, error } = await admin
    .from('profiles')
    .update(patch)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error

  // Dezaktywacja blokuje logowanie w Auth (RLS i tak odcina dane przez is_active).
  // Rolę zapisujemy też w app_metadata, żeby oba źródła się zgadzały.
  const authPatch: Record<string, unknown> = {}
  if (isActive !== undefined) authPatch.ban_duration = isActive ? 'none' : '876000h'
  if (role !== undefined) authPatch.app_metadata = { role }
  const { data: u, error: authError } = await admin.auth.admin.updateUserById(id, authPatch)
  if (authError) throw authError
  return json(toAccount(updated, u.user))
}

/** Czy konto jest zapisane przy wizytach albo wywiadach (kto utworzył, kto zmienił). */
async function hasHistory(id: string): Promise<boolean> {
  const [visits, questionnaires] = await Promise.all([
    admin
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .or(`created_by.eq.${id},updated_by.eq.${id}`),
    admin
      .from('health_questionnaires')
      .select('client_id', { count: 'exact', head: true })
      .eq('updated_by', id),
  ])
  if (visits.error || questionnaires.error) throw visits.error ?? questionnaires.error
  return !!visits.count || !!questionnaires.count
}

async function deleteAccount(me: ProfileRow, body: unknown) {
  const input = Removal.safeParse(body)
  if (!input.success) return fail('invalid_input', 400)
  const { id } = input.data

  // Wywołujący jest aktywnym adminem i nie usunie siebie, więc jeden admin zawsze zostaje.
  if (id === me.id) return fail('last_admin', 409)
  const { data: target } = await admin.from('profiles').select('id').eq('id', id).maybeSingle()
  if (!target) return fail('not_found', 404)
  if (await hasHistory(id)) return fail('account_in_use', 409)

  // Profil znika razem z kontem (on delete cascade). Gdyby historia powstała między sprawdzeniem
  // a usunięciem, FK restrict cofnie całość, a Auth zwróci ogólny błąd, więc sprawdzamy ponownie.
  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) {
    if (await hasHistory(id)) return fail('account_in_use', 409)
    throw error
  }
  return json({ id })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const me = await caller(req)
    if (typeof me === 'number') return fail('forbidden', me)
    switch (req.method) {
      case 'GET':
        return json(await listAccounts())
      case 'POST':
        return await createAccount(await req.json().catch(() => null))
      case 'PATCH':
        return await updateAccount(me, await req.json().catch(() => null))
      case 'DELETE':
        return await deleteAccount(me, await req.json().catch(() => null))
      default:
        return fail('method_not_allowed', 405)
    }
  } catch (e) {
    console.error(e)
    return fail('unknown', 500)
  }
})

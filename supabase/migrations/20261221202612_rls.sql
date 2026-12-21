-- T3.3 Uprawnienia: funkcje pomocnicze i polityki RLS według macierzy z docs/01-requirements.md.
--
-- Frontend łączy się z bazą przez API Supabase kluczem publicznym, więc to baza, a nie
-- aplikacja, decyduje, kto co widzi i zmienia. Polityki są tylko dla roli `authenticated`
-- (zalogowani); rola `anon` (bez logowania) nie dostaje żadnych uprawnień.

-- ---------------------------------------------------------------- funkcje pomocnicze

-- security definer: czytają profiles z pominięciem RLS. Bez tego polityka na profiles
-- wołałaby samą siebie (nieskończona rekurencja).
-- Sprawdzamy is_active w bazie, więc dezaktywowany pracownik traci dostęp od razu,
-- nawet jeśli jego token (JWT) jest jeszcze ważny.
create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active
  );
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active and role = 'admin'
  );
$$;

comment on function public.is_staff() is 'Zalogowany i ma aktywne konto (pracownik lub admin).';
comment on function public.is_admin() is 'Zalogowany, aktywny i z rolą admin.';

-- ---------------------------------------------------------------- uprawnienia ról

-- Obrona w głąb: oprócz braku polityk odbieramy roli anon w ogóle dostęp do tabel
-- i funkcji. Zapytanie bez logowania kończy się błędem uprawnień, a nie pustą listą.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- Funkcje triggerów nie są do wołania przez API.
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.set_updated_at() from authenticated;
revoke execute on function public.questionnaires_stamp() from authenticated;
revoke execute on function public.appointments_before_write() from authenticated;

-- Funkcji z politykami musi móc używać rola, w imieniu której działa zapytanie.
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------- polityki
-- `(select public.is_staff())` zamiast `public.is_staff()`: Postgres liczy wynik raz na
-- zapytanie, a nie dla każdego wiersza (zalecenie Supabase dla wydajności RLS).

-- profiles: personel czyta (imiona do „kto utworzył wizytę”, role).
-- Brak INSERT/UPDATE/DELETE: profil zakłada trigger, zmienia go tylko Edge Function
-- kluczem service_role (omija RLS). Dzięki temu nikt nie zmieni sobie roli.
create policy profiles_select_staff on public.profiles
  for select to authenticated
  using ((select public.is_staff()));

-- services: personel czyta, zmienia tylko admin
create policy services_select_staff on public.services
  for select to authenticated
  using ((select public.is_staff()));
create policy services_insert_admin on public.services
  for insert to authenticated
  with check ((select public.is_admin()));
create policy services_update_admin on public.services
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy services_delete_admin on public.services
  for delete to authenticated
  using ((select public.is_admin()));

-- working_hours: personel czyta, zmienia tylko admin
create policy working_hours_select_staff on public.working_hours
  for select to authenticated
  using ((select public.is_staff()));
create policy working_hours_insert_admin on public.working_hours
  for insert to authenticated
  with check ((select public.is_admin()));
create policy working_hours_update_admin on public.working_hours
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy working_hours_delete_admin on public.working_hours
  for delete to authenticated
  using ((select public.is_admin()));

-- clients: personel czyta, dodaje i edytuje, usuwa tylko admin
-- (i tylko klienta bez wizyt: pilnuje tego FK restrict)
create policy clients_select_staff on public.clients
  for select to authenticated
  using ((select public.is_staff()));
create policy clients_insert_staff on public.clients
  for insert to authenticated
  with check ((select public.is_staff()));
create policy clients_update_staff on public.clients
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));
create policy clients_delete_admin on public.clients
  for delete to authenticated
  using ((select public.is_admin()));

-- health_questionnaires: jak klienci (dane wrażliwe, wyłącznie personel)
create policy questionnaires_select_staff on public.health_questionnaires
  for select to authenticated
  using ((select public.is_staff()));
create policy questionnaires_insert_staff on public.health_questionnaires
  for insert to authenticated
  with check ((select public.is_staff()));
create policy questionnaires_update_staff on public.health_questionnaires
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));
create policy questionnaires_delete_admin on public.health_questionnaires
  for delete to authenticated
  using ((select public.is_admin()));

-- appointments: personel czyta, umawia i edytuje. Brak DELETE dla nikogo:
-- anulowanie to zmiana statusu, a historia wizyt zostaje.
create policy appointments_select_staff on public.appointments
  for select to authenticated
  using ((select public.is_staff()));
create policy appointments_insert_staff on public.appointments
  for insert to authenticated
  with check ((select public.is_staff()));
create policy appointments_update_staff on public.appointments
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

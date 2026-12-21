-- T3.1 Schemat: tabele, typy, checki, klucze obce i profil zakładany razem z kontem.
-- Reguły rezerwacji (nakładanie, godziny pracy, przeszłość) dochodzą w osobnej migracji (T3.2),
-- polityki RLS w T3.3. RLS włączamy już tutaj: bez polityk nikt nie ma dostępu, więc
-- do czasu T3.3 baza jest zamknięta, a nie otwarta.

-- ---------------------------------------------------------------- typy

create type public.app_role as enum ('admin', 'employee');
create type public.appointment_status as enum ('booked', 'cancelled');
create type public.pregnancy_answer as enum ('yes', 'no', 'na');

-- ---------------------------------------------------------------- wspólne

-- updated_at ustawia baza, a nie klient, więc nie da się go podać „z ręki”.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- profiles

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (btrim(full_name) <> '' and length(full_name) <= 120),
  role        public.app_role not null default 'employee',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.profiles is
  'Pracownicy i administratorzy. Wiersz zakłada trigger na auth.users, zmienia go tylko Edge Function admin-users. Kont nie kasujemy, tylko dezaktywujemy.';

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Profil powstaje w tej samej transakcji co konto. Imię i rolę bierzemy z app_metadata,
-- które może ustawić tylko service_role (Edge Function), więc nikt nie nada sobie roli sam.
--
-- Supabase Auth zapisuje konto w dwóch krokach: najpierw INSERT, potem UPDATE z app_metadata
-- podanym przy auth.admin.createUser(). Dlatego reagujemy też na zmianę app_metadata, ale
-- przenosimy imię lub rolę tylko wtedy, gdy zmieniła się właśnie ta wartość. Inne aktualizacje
-- konta nie nadpiszą więc roli zmienionej później w profilu.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta_name text := nullif(btrim(new.raw_app_meta_data ->> 'full_name'), '');
  meta_role text := new.raw_app_meta_data ->> 'role';
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, full_name, role)
    values (
      new.id,
      coalesce(meta_name, new.email),
      coalesce(meta_role::public.app_role, 'employee')
    );
    return new;
  end if;

  if meta_name is not null and meta_name is distinct from
     nullif(btrim(old.raw_app_meta_data ->> 'full_name'), '') then
    update public.profiles set full_name = meta_name where id = new.id;
  end if;
  if meta_role is not null and meta_role is distinct from old.raw_app_meta_data ->> 'role' then
    update public.profiles set role = meta_role::public.app_role where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger on_auth_user_app_metadata_changed
  after update of raw_app_meta_data on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- services

create table public.services (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (btrim(name) <> '' and length(name) <= 120),
  duration_minutes  integer not null
                    check (duration_minutes between 15 and 480 and duration_minutes % 15 = 0),
  price             numeric(10, 2) not null check (price >= 0),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
comment on table public.services is
  'Cennik. Usług użytych w wizytach nie kasujemy (FK restrict), tylko wyłączamy (is_active).';

create unique index services_name_unique on public.services (lower(btrim(name)));

create trigger services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- working_hours

create table public.working_hours (
  weekday     smallint primary key check (weekday between 1 and 7), -- 1 = poniedziałek … 7 = niedziela
  opens_at    time,
  closes_at   time,
  updated_at  timestamptz not null default now(),
  -- Dzień zamknięty: obie godziny puste; otwarty: jeden przedział w obrębie doby.
  -- Jawne „is not null”, bo porównanie z NULL daje NULL, a CHECK traktuje NULL jak spełniony.
  constraint working_hours_range check (
    (opens_at is null and closes_at is null)
    or (opens_at is not null and closes_at is not null and opens_at < closes_at)
  )
);
comment on table public.working_hours is
  'Jeden przedział godzin na dzień tygodnia, w czasie lokalnym gabinetu (Europe/Warsaw).';

create trigger working_hours_updated_at
  before update on public.working_hours
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- clients

create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  first_name  text not null check (btrim(first_name) <> '' and length(first_name) <= 80),
  last_name   text not null check (btrim(last_name) <> '' and length(last_name) <= 80),
  phone       text not null default ''
              check (phone = '' or phone ~ '^[+0-9][0-9 -]{6,24}$'),
  email       text not null default ''
              check (email = '' or (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254)),
  notes       text not null default '' check (length(notes) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint clients_contact_required check (phone <> '' or email <> '')
);
comment on table public.clients is
  'Karty klientów. Klienta z wizytami nie da się usunąć (FK restrict z appointments).';

create index clients_last_name_idx on public.clients (lower(last_name), lower(first_name));

create trigger clients_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- health_questionnaires

create table public.health_questionnaires (
  client_id               uuid primary key references public.clients (id) on delete cascade,
  has_allergies           boolean not null default false,
  allergies_details       text not null default '' check (length(allergies_details) <= 500),
  takes_medication        boolean not null default false,
  medication_details      text not null default '' check (length(medication_details) <= 500),
  has_chronic_disease     boolean not null default false,
  chronic_disease_details text not null default '' check (length(chronic_disease_details) <= 500),
  pregnancy               public.pregnancy_answer not null default 'no',
  pregnancy_details       text not null default '' check (length(pregnancy_details) <= 500),
  has_skin_issues         boolean not null default false,
  skin_issues_details     text not null default '' check (length(skin_issues_details) <= 500),
  additional_info         text not null default '' check (length(additional_info) <= 2000),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  updated_by              uuid references public.profiles (id) on delete restrict
);
comment on table public.health_questionnaires is
  'Wywiad zdrowotny (dane szczególnej kategorii, RODO): dostęp tylko dla aktywnego personelu przez RLS.';

-- kto i kiedy ostatnio zmienił wywiad: ustawia baza na podstawie sesji, nie klient
create function public.questionnaires_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;

create trigger health_questionnaires_stamp
  before insert or update on public.health_questionnaires
  for each row execute function public.questionnaires_stamp();

-- ---------------------------------------------------------------- appointments

create table public.appointments (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.clients (id) on delete restrict,
  service_id        uuid not null references public.services (id) on delete restrict,
  start_at          timestamptz not null,
  end_at            timestamptz not null,
  -- kopia z usługi z chwili rezerwacji: późniejsza zmiana cennika nie zmienia historii
  duration_minutes  integer not null
                    check (duration_minutes between 15 and 480 and duration_minutes % 15 = 0),
  price             numeric(10, 2) not null check (price >= 0),
  status            public.appointment_status not null default 'booked',
  cancel_reason     text not null default '' check (length(cancel_reason) <= 300),
  notes             text not null default '' check (length(notes) <= 1000),
  created_at        timestamptz not null default now(),
  created_by        uuid references public.profiles (id) on delete restrict,
  updated_at        timestamptz not null default now(),
  updated_by        uuid references public.profiles (id) on delete restrict,
  constraint appointments_end_after_start check (end_at > start_at)
);
comment on table public.appointments is
  'Wizyty. Nie kasujemy ich: anulowanie to status cancelled, który zwalnia termin.';

create index appointments_start_idx on public.appointments (start_at);
create index appointments_client_idx on public.appointments (client_id, start_at desc);

-- ---------------------------------------------------------------- RLS (polityki w T3.3)

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.working_hours enable row level security;
alter table public.clients enable row level security;
alter table public.health_questionnaires enable row level security;
alter table public.appointments enable row level security;

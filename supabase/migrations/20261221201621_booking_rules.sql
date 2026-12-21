-- T3.2 Reguły rezerwacji w bazie: obowiązują każdy kanał zapisu (aplikacja, API, SQL),
-- więc frontend może je tylko podpowiadać, a nie ich pilnować.
--
-- Błędy biznesowe zgłaszamy z SQLSTATE P0001 i kodem domenowym w treści komunikatu
-- (in_past, outside_hours, …). Frontend zamienia kod na komunikat po polsku (T4.3).
-- Nakładanie się wizyt zgłasza constraint jako 23P01 (exclusion_violation).

-- ---------------------------------------------------------------- brak nakładania się wizyt

-- Atomowo, także przy dwóch równoczesnych rezerwacjach tego samego terminu: sprawdzanie
-- „czy wolne” w aplikacji, a potem INSERT, to race condition. Przedział półotwarty [)
-- dopuszcza wizyty stykające się (10:00–11:00 i 11:00–12:00). Anulowane nie blokują terminu.
alter table public.appointments
  add constraint appointments_no_overlap
  exclude using gist (tstzrange(start_at, end_at, '[)') with &&)
  where (status = 'booked');

-- ---------------------------------------------------------------- trigger przed zapisem

create function public.appointments_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  svc            public.services%rowtype;
  wh             public.working_hours%rowtype;
  local_start    timestamp;
  local_end      timestamp;
  service_change boolean := tg_op = 'INSERT' or new.service_id is distinct from old.service_id;
  time_change    boolean;
  -- Dane demo zawierają wizyty z przeszłości (historia). app.seeding włącza tylko funkcja
  -- seed_demo_appointments z seed.sql (wyłącznie service_role); przez API nie da się go ustawić.
  seeding        boolean := coalesce(current_setting('app.seeding', true), '') = 'on';
begin
  -- anulowanej wizyty nie edytujemy i nie przywracamy (rekord zostaje jako historia)
  if tg_op = 'UPDATE' and old.status = 'cancelled' then
    raise exception 'cancelled_locked' using errcode = 'P0001',
      detail = 'Anulowanej wizyty nie można edytować.';
  end if;
  if tg_op = 'INSERT' and new.status <> 'booked' then
    raise exception 'invalid_status' using errcode = 'P0001',
      detail = 'Nowa wizyta musi mieć status booked.';
  end if;

  -- czas trwania i cena: kopia z usługi przy rezerwacji albo zmianie usługi,
  -- w pozostałych przypadkach bez zmian (klient nie może ich nadpisać)
  if service_change then
    select * into svc from public.services where id = new.service_id;
    if not found then
      raise exception 'unknown_service' using errcode = 'P0001';
    end if;
    if not svc.is_active then
      raise exception 'service_inactive' using errcode = 'P0001',
        detail = 'Tej usługi nie można już wybrać.';
    end if;
    new.duration_minutes := svc.duration_minutes;
    new.price := svc.price;
  else
    new.duration_minutes := old.duration_minutes;
    new.price := old.price;
  end if;

  -- koniec liczy baza, a nie klient
  new.end_at := new.start_at + make_interval(mins => new.duration_minutes);
  time_change := tg_op = 'INSERT' or new.start_at <> old.start_at or new.end_at <> old.end_at;

  -- Zapisy rezerwacji jeden po drugim. Bez tego dwie równoczesne rezerwacje tego samego
  -- terminu potrafią się zakleszczyć na constraincie (40P01, Postgres przerywa jedną z nich
  -- z mylącym błędem). Z blokadą druga czeka na pierwszą i dostaje czyste 23P01.
  -- Gabinet jest jeden, a blokada trwa tylko do końca transakcji, więc nie spowalnia aplikacji.
  if new.status = 'booked' and time_change then
    perform pg_advisory_xact_lock(hashtext('public.appointments'));
  end if;

  if time_change then
    if new.start_at < now() and not seeding then
      raise exception 'in_past' using errcode = 'P0001',
        detail = 'Nie można umówić wizyty w przeszłości.';
    end if;

    -- godziny pracy w czasie lokalnym gabinetu
    local_start := new.start_at at time zone 'Europe/Warsaw';
    local_end := new.end_at at time zone 'Europe/Warsaw';
    select * into wh from public.working_hours
      where weekday = extract(isodow from local_start)::smallint;
    if not found
      or wh.opens_at is null
      or local_end::date <> local_start::date
      or local_start::time < wh.opens_at
      or local_end::time > wh.closes_at
    then
      raise exception 'outside_hours' using errcode = 'P0001',
        detail = 'Wizyta musi się mieścić w godzinach pracy gabinetu.';
    end if;
  end if;

  if new.status = 'booked' then
    new.cancel_reason := '';
  end if;

  -- kto i kiedy: z sesji, nie od klienta; created_* nie zmienia się po utworzeniu
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by, new.created_by);

  return new;
end;
$$;

comment on function public.appointments_before_write() is
  'Reguły wizyty: kopia ceny i czasu z usługi, koniec = start + czas, godziny pracy (Europe/Warsaw), brak przeszłości, blokada edycji anulowanej, kto i kiedy.';

create trigger appointments_before_write
  before insert or update on public.appointments
  for each row execute function public.appointments_before_write();

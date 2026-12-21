-- Dane demo (fikcyjne). Wgrywają się automatycznie po migracjach przy `supabase db reset`.
-- Konta i wizyty dodaje potem `npm run seed:demo` (scripts/seed-demo.ts): konta trzeba
-- założyć przez API Auth, a wizyty są liczone względem bieżącego tygodnia.

-- ---------------------------------------------------------------- usługi

insert into public.services (name, duration_minutes, price, is_active) values
  ('Manicure hybrydowy',       60, 120, true),
  ('Oczyszczanie wodorowe',    90, 220, true),
  ('Laminacja rzęs',           60, 160, true),
  ('Henna brwi',               45,  70, true),
  ('Mezoterapia mikroigłowa', 120, 380, true),
  ('Zabieg nawilżający',       90, 250, true),
  ('Depilacja woskiem',        30,  90, false);

-- ---------------------------------------------------------------- godziny pracy

insert into public.working_hours (weekday, opens_at, closes_at) values
  (1, '09:00', '18:00'),
  (2, '09:00', '18:00'),
  (3, '09:00', '18:00'),
  (4, '09:00', '18:00'),
  (5, '09:00', '18:00'),
  (6, '09:00', '14:00'),
  (7, null, null);

-- ---------------------------------------------------------------- klienci i wywiady

insert into public.clients (first_name, last_name, phone, email, notes, created_at) values
  ('Marta',     'Wiśniewska', '600 100 200', 'marta.w@example.com', 'Woli terminy przed południem. Skóra wrażliwa.', now() - interval '120 days'),
  ('Natalia',   'Dąbrowska',  '601 222 333', '',                          '', now() - interval '120 days'),
  ('Karolina',  'Mazur',      '',            'k.mazur@example.com',       '', now() - interval '90 days'),
  ('Agnieszka', 'Wójcik',     '602 444 555', 'a.wojcik@example.com',      '', now() - interval '90 days'),
  ('Iwona',     'Kaczmarek',  '603 666 777', 'iwona.k@example.com',       '', now() - interval '80 days'),
  ('Julia',     'Zielińska',  '604 888 999', 'j.zielinska@example.com',   '', now() - interval '60 days'),
  ('Ola',       'Lis',        '605 101 202', '',                          '', now() - interval '60 days'),
  ('Paulina',   'Nowak',      '606 303 404', 'paulina.nowak@example.com', '', now() - interval '45 days'),
  ('Magdalena', 'Krawczyk',   '607 505 606', 'm.krawczyk@example.com',    '', now() - interval '40 days'),
  ('Zofia',     'Pawlak',     '',            'zofia.pawlak@example.com',  '', now() - interval '30 days'),
  ('Weronika',  'Michalska',  '608 707 808', 'weronika.m@example.com',    '', now() - interval '20 days'),
  ('Joanna',    'Grabowska',  '609 909 010', '',                          '', now() - interval '10 days');

-- wywiad mają wszyscy poza Karoliną Mazur i Joanną Grabowską (UI pokazuje „Brak”)
insert into public.health_questionnaires (client_id)
select id from public.clients where last_name not in ('Mazur', 'Grabowska');

update public.health_questionnaires q set
  has_allergies = true,
  allergies_details = 'Uczulenie na lateks i kwas salicylowy.',
  has_skin_issues = true,
  skin_issues_details = 'Drobne zaczerwienienia na policzkach (trądzik różowaty).',
  additional_info = 'Woli zabiegi bez intensywnych zapachów. Ostatni peeling chemiczny w październiku.'
from public.clients c
where c.id = q.client_id and c.last_name = 'Wiśniewska';

-- ---------------------------------------------------------------- wizyty (wołane ze skryptu)

-- Wizyty względem poniedziałku bieżącego tygodnia (czas Europe/Warsaw), w tym historia
-- z przeszłości. Funkcja żyje tylko w bazie z danymi demo (seed), nie w migracjach,
-- i może ją wywołać wyłącznie service_role (skrypt seed-demo.ts po założeniu kont).
create function public.seed_demo_appointments(p_admin uuid, p_employee uuid)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  monday date := date_trunc('week', now() at time zone 'Europe/Warsaw')::date;
  r record;
  new_id uuid;
  n integer := 0;
begin
  -- reguła „nie w przeszłości” nie dotyczy danych demo (historia wizyt), pozostałe tak
  perform set_config('app.seeding', 'on', true);

  for r in
    select * from (values
      -- dzień względem poniedziałku, godzina, usługa, nazwisko klienta, powód anulowania, notatka
      (-42, '10:00', 'Laminacja rzęs',          'Wiśniewska', null,                  ''),
      (-28, '15:00', 'Zabieg nawilżający',      'Wiśniewska', 'choroba',             ''),
      (-14, '09:00', 'Manicure hybrydowy',      'Wiśniewska', null,                  ''),
      (-21, '11:00', 'Oczyszczanie wodorowe',   'Kaczmarek',  null,                  ''),
      (-10, '12:00', 'Henna brwi',              'Zielińska',  null,                  ''),
      ( -7, '10:00', 'Manicure hybrydowy',      'Dąbrowska',  null,                  ''),
      (  0, '09:00', 'Manicure hybrydowy',      'Nowak',      null,                  ''),
      (  0, '10:30', 'Oczyszczanie wodorowe',   'Wiśniewska', null,                  'Skóra wrażliwa, bez kwasów.'),
      (  0, '14:00', 'Henna brwi',              'Krawczyk',   null,                  ''),
      (  1, '09:30', 'Zabieg nawilżający',      'Dąbrowska',  null,                  ''),
      (  1, '12:00', 'Manicure hybrydowy',      'Pawlak',     null,                  ''),
      (  1, '15:00', 'Zabieg nawilżający',      'Mazur',      null,                  ''),
      (  2, '10:00', 'Laminacja rzęs',          'Michalska',  null,                  ''),
      (  2, '13:00', 'Henna brwi',              'Grabowska',  null,                  ''),
      (  2, '16:00', 'Manicure hybrydowy',      'Wójcik',     'klientka przełożyła', ''),
      (  3, '09:00', 'Mezoterapia mikroigłowa', 'Wójcik',     null,                  ''),
      (  3, '16:00', 'Manicure hybrydowy',      'Zielińska',  null,                  ''),
      (  4, '11:00', 'Oczyszczanie wodorowe',   'Kaczmarek',  null,                  ''),
      (  4, '14:30', 'Laminacja rzęs',          'Nowak',      null,                  ''),
      (  5, '09:00', 'Laminacja rzęs',          'Lis',        null,                  ''),
      (  5, '11:00', 'Henna brwi',              'Krawczyk',   null,                  ''),
      (  7, '10:30', 'Oczyszczanie wodorowe',   'Wiśniewska', null,                  ''),
      (  8, '12:00', 'Manicure hybrydowy',      'Dąbrowska',  null,                  ''),
      (  9, '09:00', 'Mezoterapia mikroigłowa', 'Pawlak',     null,                  ''),
      ( 11, '15:00', 'Zabieg nawilżający',      'Michalska',  null,                  '')
    ) as t(day_offset, start_time, service_name, client_last_name, cancel_reason, notes)
  loop
    insert into public.appointments (client_id, service_id, start_at, notes, created_by, updated_by)
    select c.id, s.id,
           ((monday + r.day_offset) + r.start_time::time) at time zone 'Europe/Warsaw',
           r.notes, p_employee, case when n % 3 = 0 then p_admin else p_employee end
    from public.clients c, public.services s
    where c.last_name = r.client_last_name and s.name = r.service_name
    returning id into new_id;

    if r.cancel_reason is not null then
      update public.appointments
        set status = 'cancelled', cancel_reason = r.cancel_reason
        where id = new_id;
    end if;
    n := n + 1;
  end loop;

  -- wywiady zapisała pracowniczka (w seed.sql kont jeszcze nie było)
  update public.health_questionnaires set updated_by = p_employee where updated_by is null;
  return n;
end;
$$;

revoke execute on function public.seed_demo_appointments(uuid, uuid) from public, anon, authenticated;
grant execute on function public.seed_demo_appointments(uuid, uuid) to service_role;

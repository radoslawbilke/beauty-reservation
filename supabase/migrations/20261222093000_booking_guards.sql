-- T5.5 Dwie reguły, których dotąd pilnował tylko frontend (znalezione w przeglądzie końcowym):
--   past_locked   wizyty, która już się odbyła, nie da się zmienić ani anulować (US-07 AC5)
--   invalid_start wizyta zaczyna się w pełnym kwadransie (US-05 AC2)
--
-- Osobny trigger obok appointments_before_write. Postgres uruchamia triggery alfabetycznie,
-- więc działa po nim i anulowana wizyta nadal zgłasza cancelled_locked.

create function public.appointments_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- dane demo dodają historię wizyt, także anulowanych (patrz appointments_before_write)
  if tg_op = 'UPDATE'
    and old.end_at < now()
    and coalesce(current_setting('app.seeding', true), '') <> 'on'
  then
    raise exception 'past_locked' using errcode = 'P0001',
      detail = 'Wizyty, która już się odbyła, nie można zmienić.';
  end if;

  -- przesunięcia stref są wielokrotnością 15 minut, więc kwadranse w UTC i lokalnie się pokrywają
  if (tg_op = 'INSERT' or new.start_at <> old.start_at)
    and new.start_at <> date_bin('15 minutes', new.start_at, timestamptz '2000-01-01 00:00:00+00')
  then
    raise exception 'invalid_start' using errcode = 'P0001',
      detail = 'Wizyta musi się zaczynać w pełnym kwadransie.';
  end if;

  return new;
end;
$$;

comment on function public.appointments_guard() is
  'Reguły wizyty: odbytej nie można zmienić ani anulować, start w pełnym kwadransie.';

-- funkcja triggera, nie do wołania przez API
revoke execute on function public.appointments_guard() from public, anon, authenticated;

create trigger appointments_guard
  before insert or update on public.appointments
  for each row execute function public.appointments_guard();

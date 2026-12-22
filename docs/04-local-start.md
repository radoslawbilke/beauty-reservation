# Uruchomienie lokalne

## Wymagania

- Node.js 22.18+ albo 24.12+, npm
- Docker (dla lokalnego Supabase)
- Supabase CLI instaluje się z projektem (`npm install`), osobna instalacja nie jest potrzebna

## Kroki

```bash
git clone https://github.com/radoslawbilke/beauty-reservation.git && cd beauty-reservation
npm install
npx supabase start          # lokalny Supabase w Dockerze (razem z Edge Function admin-users)
npm run db:reset            # migracje + seed.sql + konta demo i wizyty (scripts/seed-demo.ts)
cp .env.example .env        # domyślne wartości lokalne; w razie różnic wpisz te z `npx supabase status`
npm run dev                 # http://localhost:5173
```

Podgląd bazy: Supabase Studio na http://127.0.0.1:54323 (tabele, SQL, konta) albo dowolny klient Postgres pod `postgresql://postgres:postgres@127.0.0.1:54322/postgres` (lokalne dane deweloperskie).

## Logowanie i dane demo

Konta: `admin@demo.local` i `pracownik@demo.local`, oba z hasłem `demo1234` (działa tylko lokalnie). Własne hasła ustawisz zmiennymi `DEMO_ADMIN_PASSWORD` i `DEMO_EMPLOYEE_PASSWORD` przed `npm run db:reset`.

`npm run db:reset` w każdej chwili przywraca bazę do stanu demo. Wizyty demo układają się wtedy względem bieżącego tygodnia.

## Kontrola jakości

```bash
npm run lint && npm run typecheck && npm run build
```

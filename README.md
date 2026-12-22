# Beauty Reservation

Mini-aplikacja do rezerwacji wizyt w gabinecie kosmetycznym (zadanie rekrutacyjne). Wszystkie dane są **fikcyjne**.

> Status: **aplikacja działa online**: frontend na Vercel, baza, Auth i Edge Function `admin-users` w Supabase Cloud (region UE). Całość można też uruchomić lokalnie.

## Demo
- Aplikacja: https://beauty-reservation-ten.vercel.app
- Konta testowe:

| Rola | Login |
|---|---|
| Administrator | `admin@demo.local` |
| Pracownik | `pracownik@demo.local` |

Hasła do wersji online przekazujemy osobno. Celowo nie ma ich w repozytorium, bo konto administratora może zmieniać dane i konta. Lokalnie oba konta mają hasło `demo1234`.

## Funkcje
- **Administrator:** usługi (nazwa, czas trwania, cena), godziny pracy gabinetu i konta pracowników (zakładanie, role, dezaktywacja), plus wszystko, co może pracownik.
- **Pracownik:** kalendarz tygodniowy, dodawanie, edycja i anulowanie wizyt na wolne terminy, karty klientów z danymi kontaktowymi i wywiadem zdrowotnym (5 pytań).
- **Brak podwójnych rezerwacji** gwarantowany przez bazę danych (exclusion constraint), odporny na równoczesne zapisy.
- Karty klientów i wywiad są dostępne tylko dla zalogowanych pracowników, co wymusza Row Level Security w Postgresie.

## Stack
Vue 3 · Vite · TypeScript · Vue Router · Nuxt UI · Zod · Supabase (Postgres, Auth, RLS, Edge Functions) · Vercel

**Architektura w skrócie:** front to statyczne SPA. CRUD idzie przez API Supabase (PostgREST), a reguły biznesowe i uprawnienia pilnuje Postgres (RLS, constrainty, triggery). Operacje wymagające klucza `service_role` (konta pracowników) obsługuje Edge Function. Szczegóły i uzasadnienie: [docs/02-architecture.md](docs/02-architecture.md).

## Dokumentacja
| Dokument | Zawartość |
|---|---|
| [docs/01-requirements.md](docs/01-requirements.md) | role, user stories, kryteria akceptacji, macierz uprawnień, NFR, zakres |
| [docs/02-architecture.md](docs/02-architecture.md) | architektura i uzasadnienie stacku, model danych (ERD), reguły w bazie (m.in. blokada podwójnych rezerwacji), RLS, ekrany, weryfikacja, wdrożenie |
| [docs/03-backlog.md](docs/03-backlog.md) | zadania w kolejności realizacji, Definition of Done, kamienie milowe |

Dokumentacja opisuje **aktualny** stan aplikacji i jest aktualizowana razem z kodem.

## Uruchomienie lokalne
### Wymagania
- Node.js 22.18+ albo 24.12+, npm
- Docker (dla lokalnego Supabase)
- Supabase CLI instaluje się z projektem (`npm install`), osobna instalacja nie jest potrzebna

### Kroki
```bash
git clone https://github.com/radoslawbilke/beauty-reservation.git && cd beauty-reservation
npm install
npx supabase start          # lokalny Supabase w Dockerze
npm run db:reset            # migracje + seed.sql + konta demo i wizyty (scripts/seed-demo.ts)
cp .env.example .env        # domyślne wartości lokalne; w razie różnic wpisz te z `npx supabase status`
npx supabase functions serve # Edge Function admin-users (zostaw działające, dalej w osobnym terminalu)
npm run dev                 # http://localhost:5173
```

Podgląd bazy: Supabase Studio na http://127.0.0.1:54323 (tabele, SQL, konta) albo dowolny klient Postgres pod `postgresql://postgres:postgres@127.0.0.1:54322/postgres` (lokalne dane deweloperskie).

`npm run db:reset` w każdej chwili przywraca bazę do stanu demo. Wizyty demo są liczone względem bieżącego tygodnia, więc kalendarz zawsze ma dane.

### Kontrola jakości
```bash
npm run lint && npm run typecheck && npm run build
```
Testów automatycznych świadomie nie ma (krótkie zadanie rekrutacyjne). Sposób ręcznej weryfikacji i to, co dodalibyśmy produkcyjnie, opisuje [docs/02-architecture.md](docs/02-architecture.md#5-weryfikacja).

## Wdrożenie
Push na `main` publikuje frontend automatycznie. Bazę i Edge Function wdraża się ręcznie. Pierwsze wdrożenie:

1. **Baza i funkcja** (Supabase Cloud, włączone Data API i automatyczne nadawanie dostępu do nowych tabel):
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push --remote --include-seed   # migracje + fikcyjne dane z seed.sql (tylko za pierwszym razem)
   npx supabase functions deploy admin-users --use-api
   ```
   Kolejne migracje: `npx supabase db push --remote`. Bez `--remote` komenda działa na lokalnej bazie.
2. **Rejestracja publiczna:** wyłączona w panelu (Authentication → Sign In / Providers → Allow new users to sign up). Migracje nie przenoszą tego ustawienia z `config.jsonc`.
3. **Konta demo i wizyty:** `npm run seed:demo` ze zmiennymi `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `DEMO_ADMIN_PASSWORD` i `DEMO_EMPLOYEE_PASSWORD`. Bez własnych haseł skrypt nie uruchomi się poza lokalną bazą.
4. **Vercel:** import repozytorium (preset Vite) i zmienne `VITE_SUPABASE_URL` oraz `VITE_SUPABASE_PUBLISHABLE_KEY`. Trasy SPA obsługuje `vercel.json`. Klucza sekretnego nie dodajemy, frontend go nie używa.

## Decyzje i ograniczenia
- Jeden gabinet jako jeden zasób, więc wizyty nie mogą się nakładać globalnie.
- Każdy dzień ma jeden przedział godzin pracy. Przerw, świąt i dni wolnych nie obsługujemy.
- Anulowanie nie kasuje wizyty, tylko zmienia jej status i zwalnia termin.
- Konta pracowników zakłada admin w aplikacji, z hasłem tymczasowym (bez wysyłki e-maili). Kont nie usuwamy, tylko dezaktywujemy, bo są podpięte pod historię wizyt.
- **RODO:** wywiad zdrowotny to dane szczególnej kategorii. Produkcyjnie trzeba by dodać zgody, politykę retencji, audyt odczytów i umowę powierzenia (DPA) z dostawcą.

# Beauty Reservation

Mini-aplikacja do rezerwacji wizyt w gabinecie kosmetycznym (zadanie rekrutacyjne). Wszystkie dane są **fikcyjne**.

> Status: **aplikacja działa w całości na lokalnym Supabase** (Auth, Postgres z RLS i regułami rezerwacji, Edge Function `admin-users`). Logowanie lokalnie: `admin@demo.local` / `pracownik@demo.local`, hasło `demo1234`. Baza, konta demo i Edge Function działają też w Supabase Cloud (z innymi hasłami). Następny krok: frontend na Vercel.

## Demo
- Aplikacja: _TBD (Vercel)_
- Konta testowe:

| Rola | Login | Hasło |
|---|---|---|
| Administrator | `admin@demo.local` | _TBD_ |
| Pracownik | `pracownik@demo.local` | _TBD_ |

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
_Do uzupełnienia po implementacji._ Planowany przebieg:

### Wymagania
- Node.js 22+ (LTS), npm
- Docker (dla lokalnego Supabase)
- Supabase CLI instaluje się z projektem (`npm install`), osobna instalacja nie jest potrzebna

### Kroki
```bash
git clone https://github.com/radoslawbilke/beauty-reservation.git && cd beauty-reservation
npm install
npx supabase start          # lokalny Supabase w Dockerze
npm run db:reset            # migracje + seed.sql + konta demo i wizyty (scripts/seed-demo.ts)
npx supabase functions serve # Edge Function admin-users (osobny terminal)
cp .env.example .env        # wpisz VITE_SUPABASE_URL i VITE_SUPABASE_PUBLISHABLE_KEY z wyjścia `supabase start`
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
_Do uzupełnienia._ Supabase Cloud (`supabase db push`, `supabase functions deploy admin-users`) + Vercel jako hosting statyczny (zmienne `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).

## Decyzje i ograniczenia
- Jeden gabinet jako jeden zasób, więc wizyty nie mogą się nakładać globalnie.
- Każdy dzień ma jeden przedział godzin pracy. Przerw, świąt i dni wolnych nie obsługujemy.
- Anulowanie nie kasuje wizyty, tylko zmienia jej status i zwalnia termin.
- Konta pracowników zakłada admin w aplikacji, z hasłem tymczasowym (bez wysyłki e-maili). Kont nie usuwamy, tylko dezaktywujemy, bo są podpięte pod historię wizyt.
- **RODO:** wywiad zdrowotny to dane szczególnej kategorii. Produkcyjnie trzeba by dodać zgody, politykę retencji, audyt odczytów i umowę powierzenia (DPA) z dostawcą.

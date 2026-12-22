# Beauty Reservation

Mini-aplikacja do rezerwacji wizyt w gabinecie kosmetycznym. Wszystkie dane są **fikcyjne**.

![Kalendarz tygodniowy z wizytami](docs/images/calendar.png)

## Demo

- Aplikacja: https://beauty-reservation-ten.vercel.app
- Konta testowe:

| Rola          | Login                  |
| ------------- | ---------------------- |
| Administrator | `admin@demo.local`     |
| Pracownik     | `pracownik@demo.local` |

Hasła do wersji online przekazujemy osobno. Celowo nie ma ich w repozytorium, bo konto administratora może zmieniać dane i konta.

### Co warto sprawdzić
1. **Podwójna rezerwacja:** otwórz kalendarz w dwóch oknach (np. zwykłym i prywatnym), wybierz ten sam wolny termin i zapisz w obu. Uda się tylko pierwszy zapis, drugie okno pokaże „Termin jest już zajęty”.
2. **Role:** administrator ma dodatkowo usługi, godziny pracy i konta. Pracownik ich nie zmieni, także bezpośrednio przez API, bo pilnuje tego baza.
3. **Dezaktywacja konta:** załóż nowe konto pracownika, zaloguj się na nie w drugim oknie i dezaktywuj je jako administrator. Traci dostęp do danych od razu, mimo otwartej sesji.
4. **Karta klienta:** wywiad zdrowotny i historia wizyt, np. u Marty Wiśniewskiej.

## Funkcje

- **Administrator:** usługi (nazwa, czas trwania, cena), godziny pracy gabinetu i konta pracowników (zakładanie, role, dezaktywacja), plus wszystko, co może pracownik.
- **Pracownik:** kalendarz tygodniowy, dodawanie, edycja i anulowanie wizyt na wolne terminy, karty klientów z danymi kontaktowymi i wywiadem zdrowotnym (5 pytań).
- **Brak podwójnych rezerwacji** gwarantowany przez bazę danych (exclusion constraint), odporny na równoczesne zapisy.
- Karty klientów i wywiad są dostępne tylko dla zalogowanych pracowników, co wymusza Row Level Security w Postgresie.

## Stack

Vue 3 · Vite · TypeScript · Vue Router · Nuxt UI · Zod · Supabase (Postgres, Auth, RLS, Edge Functions) · Vercel

**Architektura w skrócie:** front to statyczne SPA. CRUD idzie przez API Supabase (PostgREST), a reguły biznesowe i uprawnienia pilnuje Postgres (RLS, constrainty, triggery). Operacje wymagające klucza `service_role` (konta pracowników) obsługuje Edge Function. Szczegóły i uzasadnienie: [docs/02-architecture.md](docs/02-architecture.md).

## Dokumentacja

| Dokument                                           | Zawartość                                                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [docs/01-requirements.md](docs/01-requirements.md) | role, user stories, kryteria akceptacji, macierz uprawnień, NFR, zakres                                                                           |
| [docs/02-architecture.md](docs/02-architecture.md) | architektura i uzasadnienie stacku, model danych (ERD), reguły w bazie (m.in. blokada podwójnych rezerwacji), RLS, ekrany, weryfikacja, wdrożenie |
| [docs/03-backlog.md](docs/03-backlog.md)           | zadania w kolejności realizacji, Definition of Done, kamienie milowe                                                                              |

## Uruchomienie lokalne

### Wymagania

- Node.js 22.18+ albo 24.12+, npm
- Docker (dla lokalnego Supabase)
- Supabase CLI instaluje się z projektem (`npm install`), osobna instalacja nie jest potrzebna

### Kroki

```bash
git clone https://github.com/radoslawbilke/beauty-reservation.git && cd beauty-reservation
npm install
npx supabase start          # lokalny Supabase w Dockerze (razem z Edge Function admin-users)
npm run db:reset            # migracje + seed.sql + konta demo i wizyty (scripts/seed-demo.ts)
cp .env.example .env        # domyślne wartości lokalne; w razie różnic wpisz te z `npx supabase status`
npm run dev                 # http://localhost:5173
```

Podgląd bazy: Supabase Studio na http://127.0.0.1:54323 (tabele, SQL, konta) albo dowolny klient Postgres pod `postgresql://postgres:postgres@127.0.0.1:54322/postgres` (lokalne dane deweloperskie).

`npm run db:reset` w każdej chwili przywraca bazę do stanu demo. Wizyty demo układają się wtedy względem bieżącego tygodnia.

### Kontrola jakości

```bash
npm run lint && npm run typecheck && npm run build
```

Testów automatycznych świadomie nie ma - krótkie zadanie.

## Wdrożenie
Frontend publikuje Vercel, automatycznie po każdym pushu na `main`. Baza, Auth i Edge Function działają w Supabase Cloud (region UE). Kroki: [docs/02-architecture.md](docs/02-architecture.md#6-środowiska-i-wdrożenie).

## Decyzje i ograniczenia

- Jeden gabinet jako jeden zasób, więc wizyty nie mogą się nakładać globalnie.
- Każdy dzień ma jeden przedział godzin pracy. Przerw, świąt i dni wolnych nie obsługujemy.
- Anulowanie nie kasuje wizyty, tylko zmienia jej status i zwalnia termin.
- Konta pracowników zakłada admin w aplikacji, z hasłem tymczasowym (bez wysyłki e-maili). Kont nie usuwamy, tylko dezaktywujemy, bo są podpięte pod historię wizyt.
- **RODO:** wywiad zdrowotny to dane szczególnej kategorii. Produkcyjnie trzeba by dodać zgody, politykę retencji, audyt odczytów i umowę powierzenia (DPA) z dostawcą.

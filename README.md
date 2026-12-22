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

Hasła do wersji online przekazujemy osobno.

## Funkcje

- **Administrator:** usługi (nazwa, czas trwania, cena), godziny pracy gabinetu i konta pracowników (zakładanie, role, dezaktywacja, usuwanie), plus wszystko, co może pracownik.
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
| [docs/04-local-start.md](docs/04-local-start.md)   | uruchomienie na własnym komputerze: wymagania, kroki, dane demo, kontrola jakości                                                                 |

## Wdrożenie

Frontend publikuje Vercel, automatycznie po każdym pushu na `main`. Baza, Auth i Edge Function działają w Supabase Cloud (region UE). Kroki: [docs/02-architecture.md](docs/02-architecture.md#6-środowiska-i-wdrożenie).

## Decyzje i ograniczenia

- Testów automatycznych nie ma ze względu na zakres zadania, a user stories są sprawdzone ręcznie. Plan testów na produkcję: [docs/02-architecture.md](docs/02-architecture.md#5-weryfikacja).
- Jeden gabinet jako jeden zasób, więc wizyty nie mogą się nakładać globalnie.
- Każdy dzień ma jeden przedział godzin pracy. Przerw, świąt i dni wolnych nie obsługujemy.
- Anulowanie nie kasuje wizyty, tylko zmienia jej status i zwalnia termin.
- Konta pracowników zakłada admin w aplikacji, z hasłem tymczasowym (bez wysyłki e-maili).
- Usługi, konta i klientów można usunąć tylko wtedy, gdy nie mają historii (wizyt, a przy kontach także wywiadów). Usługi i konta z historią można wyłączyć.
- **RODO:** wywiad zdrowotny to dane szczególnej kategorii. Produkcyjnie trzeba by dodać zgody, politykę retencji, audyt odczytów i umowę powierzenia (DPA) z dostawcą.

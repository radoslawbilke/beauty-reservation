# 03. Backlog

Status: **w realizacji** · Ostatnia aktualizacja: 2026-12-21

Zadania są ułożone w kolejności realizacji. Każde zadanie to osobny commit, a zadanie jest skończone dopiero wtedy, gdy spełnia „Definition of Done”. Odhaczamy `[x]` na bieżąco.

Rozmiar: **S** do ~1 h · **M** ~2–3 h · **L** ~pół dnia. W nawiasach odwołania do user stories z [01-requirements.md](01-requirements.md).

## Definition of Done
- Kod przechodzi `npm run lint`, `npm run typecheck` i `npm run build`.
- Reguły biznesowe i uprawnienia są wymuszone w bazie, a nie tylko w UI.
- Zadanie jest sprawdzone ręcznie w przeglądarce na lokalnym Supabase według kryteriów akceptacji danej user story.
- UI jest zgodny z makietami i stylem z [02-architecture.md](02-architecture.md), działa też na tablecie.
- Dokumentacja (`docs/`, README) jest zaktualizowana, jeśli zadanie coś w niej zmienia.

---

## E0. Przygotowanie lokalne
- [x] **T0.1** Lokalnie: Node 22+, Docker Desktop, Supabase CLI (jako zależność projektu). **S**

## E1. Szkielet projektu
- [x] **T1.1** Inicjalizacja Vue 3 + Vite + TypeScript strict, Vue Router, ESLint + oxlint, Prettier, struktura katalogów z architektury. **M**
- [x] **T1.2** Nuxt UI (wersja dla Vue/Vite), Tailwind i motyw zgodny ze stylem (kolory, font Jost, zaokrąglenia 4/6/8 px, cele dotyku ≥ 44 px). **M**
- [x] **T1.3** Klient `supabase-js` (`src/lib/supabase.ts`), `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`), `supabase init` i lokalny start w Dockerze. **S**

## E2. Frontend na danych demo (US-01 – US-09)
Wszystkie ekrany z makiet działają na warstwie danych w pamięci (`src/api`), która odtwarza reguły bazy. Dzięki temu UI można przeklikać przed podpięciem Supabase.
- [x] **T2.1** Typy domenowe, warstwa danych `src/api` (mock z regułami: nakładanie wizyt, godziny pracy, przeszłość, blokada anulowanej, restrict przy usuwaniu klienta, ochrona ostatniego admina), dane demo. **M**
- [x] **T2.2** Logowanie wg makiety, guardy Vue Router (`meta.public`, `meta.requiresAdmin`), `useAuth()`, layout z menu zależnym od roli. (US-01) **M**
- [x] **T2.3** Kalendarz: własna siatka tygodnia i dnia, nawigacja, godziny poza pracą, klik w wolne pole → nowa wizyta, przełącznik „pokaż anulowane”. (US-04) **L**
- [x] **T2.4** Okno wizyty: wyszukiwarka klienta, szybkie dodanie klienta, usługa, data, wolne godziny z `computeFreeSlots()`, podsumowanie, kto i kiedy utworzył i zmienił, anulowanie z powodem, komunikaty błędów. (US-05 – US-07) **L**
- [x] **T2.5** Klienci: lista z wyszukiwarką i paginacją, dodawanie i edycja (Zod), karta klienta z wywiadem (podgląd i edycja), historia wizyt, usuwanie tylko przez admina. (US-08) **L**
- [x] **T2.6** Admin: usługi (lista, dodawanie, edycja, wyłączanie), godziny pracy (z ostrzeżeniem o wizytach poza nowymi godzinami), konta pracowników. (US-02, US-03, US-09) **L**

## E3. Baza danych
- [x] **T3.1** Migracja: tabele (w tym `profiles.is_active`, `health_questionnaires.updated_by`), typy enum, checki i klucze obce (`restrict` / `cascade` wg architektury), trigger zakładający profil z `app_metadata` przy tworzeniu konta. **M**
- [x] **T3.2** Constraint blokujący nakładanie się wizyt i trigger `appointments_before_write` (koniec wizyty, kopia ceny i czasu usługi, godziny pracy, brak przeszłości, blokada edycji anulowanej). (US-05, US-06, US-07) **L**
- [x] **T3.3** Funkcje `is_staff()` i `is_admin()` (uwzględniają `is_active`) oraz polityki RLS dla wszystkich tabel zgodnie z macierzą uprawnień. (US-02, US-03, US-08, US-09) **M**
- [x] **T3.4** Seed: `seed.sql` (usługi, godziny pracy, fikcyjni klienci z wywiadami) i `scripts/seed-demo.ts` (konta admina i pracownika przez Auth Admin API, wizyty na najbliższe dni). **M**
- [x] **T3.5** Generowanie typów TS z bazy (`supabase gen types`) jako skrypt npm. **S**

## E4. Podpięcie Supabase
- [x] **T4.1** Logowanie i sesja przez Supabase Auth (`useAuth()` na `onAuthStateChange`), profil z `profiles`. (US-01) **M**
- [x] **T4.2** `src/api` na supabase-js: usługi, godziny pracy, klienci, wywiad, wizyty (te same sygnatury funkcji, więc widoki się nie zmieniają). **L**
- [x] **T4.3** Mapowanie błędów Postgresa na `ApiError` (`23P01` → termin zajęty, `P0001` z kodem z triggera, `23503` → klient z wizytami). (US-06) **S**
- [x] **T4.4** Edge Function `admin-users` (GET/POST/PATCH): weryfikacja JWT, sprawdzenie roli admina, walidacja Zod, ochrona ostatniego admina, operacje przez `service_role`, blokada logowania przy dezaktywacji. Podpięcie ekranu kont. (US-09) **L**
- [x] **T4.5** Usunięcie mocka i ręczna weryfikacja wszystkich user stories na lokalnym Supabase (scenariusze z architektury, § 5). **M**

## E5. Wdrożenie i oddanie
- [x] **T5.1** Repozytorium na GitHubie: prywatne, dostęp przez zaproszenie (Settings → Collaborators); można je później upublicznić, historia nie zawiera sekretów. **S**
- [x] **T5.2** Supabase Cloud (region EU): migracje (`db push`), deploy Edge Function (`functions deploy admin-users`), seed i konta demo (`seed-demo.ts`), wyłączona rejestracja publiczna. **S**
- [x] **T5.3** Deploy SPA na Vercel: build statyczny, rewrite tras do `index.html`, zmienne `VITE_*`, sprawdzenie na produkcji. **S**
- [x] **T5.4** README: link do demo, loginy (hasła przekazywane osobno), opis projektu; uruchomienie lokalne w `docs/04-local-start.md`, wdrożenie w `docs/02-architecture.md`. **S**
- [x] **T5.5** Przegląd końcowy: każda user story sprawdzona ręcznie z kryteriami akceptacji (w tym próba podwójnej rezerwacji z dwóch kart przeglądarki), przegląd bezpieczeństwa (RLS, Edge Function, `service_role` tylko po stronie serwera, brak sekretów w repo i w bundlu). **M**
- [x] **T5.6** Usuwanie usług bez wizyt i kont bez historii (`DELETE` w `admin-users`), z potwierdzeniem i komunikatem, gdy historia na to nie pozwala. (US-02, US-09) **S**

---

## Kamienie milowe
1. **M1: klikalny frontend** (E1 + E2): wszystkie ekrany z makiet działają na danych demo.
2. **M2: aplikacja na prawdziwej bazie** (E3 + E4): reguły w Postgresie, RLS, Auth i Edge Function, mock usunięty.
3. **M3: oddanie** (E5): repozytorium, demo online, README.

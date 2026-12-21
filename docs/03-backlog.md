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
- [x] **T1.2** Nuxt UI (wersja dla Vue/Vite), Tailwind i motyw zgodny ze stylem (kolory, fonty Montserrat i League Spartan, `radius: 0`, cele dotyku ≥ 44 px). **M**
- [x] **T1.3** Klient `supabase-js` (`src/lib/supabase.ts`), `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`), `supabase init` i lokalny start w Dockerze. **S**

## E2. Baza danych
- [ ] **T2.1** Migracja: tabele (w tym `profiles.is_active`), typy enum, checki i klucze obce (`restrict` / `cascade` wg architektury), trigger zakładający profil z `app_metadata` przy tworzeniu konta. **M**
- [ ] **T2.2** Constraint blokujący nakładanie się wizyt i trigger `appointments_before_write` (koniec wizyty, kopia ceny i czasu usługi, godziny pracy, brak przeszłości, blokada edycji anulowanej). (US-05, US-06, US-07) **L**
- [ ] **T2.3** Funkcje `is_staff()` i `is_admin()` (uwzględniają `is_active`) oraz polityki RLS dla wszystkich tabel zgodnie z macierzą uprawnień. (US-02, US-03, US-08, US-09) **M**
- [ ] **T2.4** Seed: `seed.sql` (5 usług, godziny pracy, ~10 fikcyjnych klientów z wywiadami) i `scripts/seed-demo.ts` (konta admina i pracownika przez Auth Admin API, wizyty na najbliższe dni). **M**
- [ ] **T2.5** Generowanie typów TS z bazy (`supabase gen types`) jako skrypt npm. **S**

## E3. Logowanie i role (US-01)
- [ ] **T3.1** Ekran logowania wg makiety i komunikat błędu, który nie zdradza, czy konto istnieje. **M**
- [ ] **T3.2** Guardy Vue Router (`meta.requiresAuth`, `meta.requiresAdmin`), composable `useCurrentUser()` z rolą i nasłuchem zmian sesji (`onAuthStateChange`). **M**
- [ ] **T3.3** Layout aplikacji: menu boczne zależne od roli, dane użytkownika, wylogowanie. **M**

## E4. Panel administratora (US-02, US-03, US-09)
- [ ] **T4.1** Usługi: lista, dodawanie i edycja (z wyłączaniem), walidacja Zod (czas co 15 min w zakresie 15–480, cena ≥ 0). **L**
- [ ] **T4.2** Godziny pracy: formularz 7 dni z walidacją, że otwarcie jest przed zamknięciem. **M**
- [ ] **T4.3** Ostrzeżenie o zaplanowanych wizytach, które wypadają poza nowymi godzinami. **S**
- [ ] **T4.4** Edge Function `admin-users` (GET/POST/PATCH): weryfikacja JWT, sprawdzenie roli admina, walidacja Zod, ochrona ostatniego admina, operacje przez `service_role`, blokada logowania przy dezaktywacji. **L**
- [ ] **T4.5** Ekran `/admin/users`: lista kont, dodanie pracownika, zmiana roli, (de)aktywacja, czytelne komunikaty błędów. **M**

## E5. Klienci (US-08)
- [ ] **T5.1** Lista klientów z wyszukiwarką i paginacją. **M**
- [ ] **T5.2** Tworzenie i edycja klienta (wymagany telefon lub e-mail). **M**
- [ ] **T5.3** Karta klienta: dane, wywiad (5 pytań, edycja, data aktualizacji) i historia wizyt. **L**
- [ ] **T5.4** Usuwanie klienta tylko przez admina, z komunikatem, gdy klient ma wizyty. **S**

## E6. Kalendarz i wizyty (US-04 – US-07)
- [ ] **T6.1** `computeFreeSlots()` jako czysta funkcja (granice godzin, wizyty stykające się, przeszłość, zmiana czasu letniego). **S**
- [ ] **T6.2** Kalendarz z FullCalendar: widok tygodnia i dnia, nawigacja, wyszarzone godziny poza pracą, styl wg makiety. **L**
- [ ] **T6.3** Pobieranie wizyt dla widocznego zakresu, przełącznik „pokaż anulowane”. **M**
- [ ] **T6.4** Okno nowej wizyty: wyszukiwarka klienta, szybkie dodanie klienta, usługa, data, wolne godziny. **L**
- [ ] **T6.5** Edycja wizyty (te same reguły), podsumowanie oraz informacja, kto i kiedy utworzył i zmienił wizytę. **M**
- [ ] **T6.6** Anulowanie wizyty z opcjonalnym powodem. **S**
- [ ] **T6.7** Tłumaczenie błędów bazy na komunikaty („Termin jest już zajęty”, poza godzinami, przeszłość) i odświeżenie danych przy konflikcie. **M**

## E7. Wdrożenie i oddanie (później, na razie pracujemy lokalnie)
- [ ] **T7.1** Repozytorium na GitHubie (publiczne, bo trafia do rekrutera). **S**
- [ ] **T7.2** Supabase Cloud (region EU): migracje (`db push`), deploy Edge Function (`functions deploy admin-users`), seed i konta demo (`seed-demo.ts`), wyłączona rejestracja publiczna. **S**
- [ ] **T7.3** Deploy SPA na Vercel: build statyczny, rewrite tras do `index.html`, zmienne `VITE_*`, sprawdzenie na produkcji. **S**
- [ ] **T7.4** README: link do demo, dane logowania, instrukcja uruchomienia (uzupełnienie TBD). **S**
- [ ] **T7.5** Przegląd końcowy: każda user story sprawdzona ręcznie z kryteriami akceptacji (w tym próba podwójnej rezerwacji z dwóch kart przeglądarki), przegląd bezpieczeństwa (RLS, Edge Function, `service_role` tylko po stronie serwera, brak sekretów w repo i w bundlu). **M**

---

## Kamienie milowe
1. **M1: fundament** (E1 + E2): baza z regułami i danymi demo, pusta aplikacja działa lokalnie.
2. **M2: aplikacja działa lokalnie** (E3–E6): wszystkie user stories.
3. **M3: oddanie** (E7): repozytorium, demo online, README.

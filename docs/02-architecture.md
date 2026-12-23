# 02. Architektura i projekt

Status: **zatwierdzone** · Ostatnia aktualizacja: 2026-12-21

## 1. Przegląd
```mermaid
flowchart LR
  B[Przeglądarka<br/>Vue 3 SPA] -- "supabase-js (JWT użytkownika)" --> API[Supabase API<br/>PostgREST + Auth]
  API --> PG[(Postgres<br/>RLS + constraints + triggers)]
  B -- "functions.invoke (JWT)" --> EF[Edge Function<br/>admin-users]
  EF -- "service_role" --> AUTH[Auth Admin API]
  EF --> PG
  V[Vercel<br/>hosting statyczny] -. serwuje pliki .-> B
```
- **Frontend:** Vue 3 + Vite, TypeScript, Vue Router, Nuxt UI (Tailwind, wersja dla Vue/Vite), Zod, `@supabase/supabase-js`. Aplikacja to SPA budowane do plików statycznych.
- **Backend:** Supabase:
  - **Postgres 15+ i PostgREST.** PostgREST wystawia REST API na podstawie schematu bazy, a uprawnienia (RLS) i reguły biznesowe (constrainty, triggery) egzekwuje Postgres. To jest nasz backend dla całego CRUD-a.
  - **Auth** (e-mail + hasło, rejestracja publiczna wyłączona).
  - **Edge Function `admin-users`** (TypeScript, Deno) do operacji, które wymagają klucza `service_role`: zakładanie kont pracowników, zmiana roli, dezaktywacja, usuwanie.
- **Hosting:** Vercel (pliki statyczne SPA) + Supabase Cloud (baza, Auth, Edge Functions). Do pracy lokalnej służy Supabase w Dockerze.

### Dlaczego taki stack
- **Supabase** daje gotowe Auth, hostowanego Postgresa, migracje i funkcje serverless, więc czas idzie na logikę domenową, a nie na infrastrukturę.
- **Reguły w bazie.** Uprawnienia (RLS) i reguły biznesowe siedzą w Postgresie, więc obowiązują każdego klienta API, nie tylko nasz frontend. Brak podwójnych rezerwacji da się zagwarantować tylko w bazie (patrz § 2), więc i tak musi tam być.
- **Vue SPA zamiast Nuxta.** Aplikacja jest w całości za logowaniem, więc SSR i SEO nic nie dają, a SSR z Supabase Auth (sesja w cookies) to dodatkowa złożoność. Jedyny kod serwerowy, którego potrzebujemy, to operacje na kontach, a do tego wystarcza Edge Function. Front jest więc tylko frontem, a cały backend jest w jednym miejscu.
- **Koszt:** logika w SQL jest mniej widoczna niż kod aplikacji, więc reguły są opisane w tym dokumencie. Supabase Auth i Edge Functions to pewne uzależnienie od dostawcy, ale sama baza to zwykły Postgres.

### Gdzie jest backend: zasada podziału
| Operacja | Droga | Dlaczego |
|---|---|---|
| CRUD: wizyty, klienci, wywiad, usługi, godziny pracy | supabase-js → PostgREST → Postgres | RLS, constrainty i triggery w bazie wystarczają. Własny endpoint powieliłby te same reguły i nic nie dodał. |
| Konta pracowników (załóż, zmień rolę, dezaktywuj, usuń) | Edge Function `admin-users` | Wymaga klucza `service_role`, który nie może trafić do przeglądarki. |

**Kiedy przeszlibyśmy na własne API przed bazą:** gdy dojdą integracje zewnętrzne (SMS, płatności), wieloetapowe operacje z efektami ubocznymi, albo gdy front ma nie znać schematu bazy (np. publiczne API dla wielu klientów). Wtedy endpointy działałyby z JWT użytkownika, żeby RLS dalej chronił dane.

## 2. Model danych
```mermaid
erDiagram
  profiles ||--o{ appointments : "created_by / updated_by"
  clients ||--|| health_questionnaires : has
  clients ||--o{ appointments : books
  services ||--o{ appointments : "for"
  profiles { uuid id PK "= auth.users.id" text full_name app_role role bool is_active }
  services { uuid id PK text name int duration_minutes numeric price bool is_active }
  working_hours { smallint weekday PK "1=pon..7=niedz" time opens_at time closes_at }
  clients { uuid id PK text first_name text last_name text phone text email text notes }
  health_questionnaires { uuid client_id PK_FK bool has_allergies text allergies_details bool takes_medication text medication_details bool has_chronic_disease text chronic_disease_details text pregnancy "yes|no|na" text pregnancy_details bool has_skin_issues text skin_issues_details text additional_info timestamptz updated_at uuid updated_by }
  appointments { uuid id PK uuid client_id FK uuid service_id FK timestamptz start_at timestamptz end_at int duration_minutes "snapshot" numeric price "snapshot" appointment_status status text cancel_reason text notes }
```
Każda tabela ma `created_at` i `updated_at`. `appointments` ma też `created_by` i `updated_by`.

### Kluczowe reguły w bazie
1. **Brak nakładania wizyt:**
   ```sql
   alter table appointments add constraint appointments_no_overlap
     exclude using gist (tstzrange(start_at, end_at, '[)') with &&)
     where (status = 'booked');
   ```
   - Dlaczego w bazie: sprawdzanie „czy wolne” w aplikacji, a potem INSERT to race condition. Dwóch pracowników mogłoby jednocześnie zarezerwować ten sam slot. Constraint jest atomowy i obowiązuje każdy kanał zapisu.
   - Przedział półotwarty `[)` dopuszcza wizyty stykające się końcem i początkiem (10:00–11:00 i 11:00–12:00).
   - Warunek `status = 'booked'` sprawia, że anulowanie od razu zwalnia termin.
   - Rozbudowa: przy wielu gabinetach lub pracownikach dochodzi `resource_id with =` (rozszerzenie `btree_gist`).
2. **Trigger `appointments_before_write`:**
   - przy INSERT albo zmianie usługi kopiuje `duration_minutes` i `price` z usługi (snapshot, więc późniejsza zmiana cennika nie zmienia historii),
   - liczy `end_at = start_at + duration`,
   - sprawdza, czy `[start, end)` w czasie lokalnym `Europe/Warsaw` mieści się w `working_hours` danego dnia,
   - blokuje start w przeszłości (INSERT i zmiana terminu),
   - blokuje edycję wizyty `cancelled`, a powrót z `cancelled` do `booked` jest niedozwolony,
   - ustawia `updated_by = auth.uid()` i `updated_at`, a `created_by` i `created_at` zostają bez zmian po utworzeniu,
   - odrzuca wyłączoną usługę (`service_inactive`) i nową wizytę ze statusem innym niż `booked` (`invalid_status`),
   - błędy zgłasza jako `P0001` z kodem domenowym w treści (`in_past`, `outside_hours`, `cancelled_locked`, …), a nakładanie się wizyt jako `23P01` z constraintu,
   - zapisy rezerwacji (nowy termin albo jego zmiana) bierze po kolei przez `pg_advisory_xact_lock`. Bez tego dwie równoczesne rezerwacje tego samego terminu potrafią się zakleszczyć na constraincie (`40P01`), a Postgres przerywa jedną z nich mylącym błędem. Z blokadą druga czeka na pierwszą i dostaje czyste `23P01`. Gabinet jest jeden, a blokada trwa do końca transakcji, więc nie spowalnia aplikacji.
   - Dane demo zawierają wizyty z przeszłości. Regułę „nie w przeszłości” wyłącza ustawienie transakcji `app.seeding = on`. Włącza je tylko funkcja `seed_demo_appointments` z `seed.sql` (nie ma jej w migracjach), którą może wywołać wyłącznie `service_role`. Zalogowany użytkownik nie ustawi tej zmiennej przez API. Godziny pracy i nakładanie się obowiązują zawsze.
   - Obok działa mały trigger `appointments_guard`: wizyty, która już się odbyła, nie da się zmienić ani anulować (`past_locked`), a start musi wypadać w pełnym kwadransie (`invalid_start`).
3. **Checki:** `duration_minutes between 15 and 480 and duration_minutes % 15 = 0`, `price >= 0`, `opens_at < closes_at` (albo obie godziny puste = dzień zamknięty), telefon lub e-mail u klienta, format telefonu i e-maila, limity długości tekstów. Nazwa usługi jest unikalna bez względu na wielkość liter. `updated_at` (i `updated_by` wywiadu) ustawia trigger, a nie klient. RLS jest włączone na wszystkich tabelach od pierwszej migracji, więc bez polityk baza jest zamknięta, a nie otwarta.
4. **Usługi:** FK z `appointments` z `on delete restrict`. Usługę bez wizyt admin może usunąć, a usługę z wizytami tylko wyłączyć (`is_active`). UI blokuje wtedy przycisk, ale ostatecznie decyduje FK.
5. **Klienci:** `appointments.client_id` ma `on delete restrict`, więc klienta z wizytami nie da się usunąć. `health_questionnaires.client_id` ma `on delete cascade`, więc wywiad znika razem z klientem.
6. **Profile:** trigger na `auth.users` zakłada wiersz w `profiles` z imieniem i rolą z `raw_app_meta_data`. Supabase Auth zapisuje konto w dwóch krokach (INSERT, potem UPDATE z `app_metadata`), dlatego trigger działa też przy zmianie `raw_app_meta_data` i przenosi imię lub rolę tylko wtedy, gdy zmieniła się właśnie ta wartość. `app_metadata` może ustawić tylko `service_role`, więc użytkownik nie nada sobie roli sam. Konto i profil powstają atomowo. Usunięcie konta kasuje też profil (`on delete cascade`), ale tylko gdy konto nie ma historii: `created_by` i `updated_by` w wizytach oraz `updated_by` w wywiadach mają `on delete restrict`. Konto z historią można tylko dezaktywować.

## 3. Bezpieczeństwo
### RLS
Funkcje pomocnicze `security definer`: `is_staff()` (ma **aktywny** profil) i `is_admin()` (aktywny profil z rolą admin). Sprawdzanie `is_active` w bazie sprawia, że dezaktywowany pracownik traci dostęp od razu, nawet jeśli jego JWT jest jeszcze ważny. Na wszystkich tabelach `enable row level security`, a rola `anon` nie ma żadnych polityk. Dodatkowo roli `anon` odebrane są wszystkie uprawnienia do tabel i funkcji, więc zapytanie bez logowania kończy się błędem `42501`, a nie pustą listą. Funkcji triggerów nie da się wywołać przez API. W politykach `(select public.is_staff())` zamiast samego wywołania, żeby Postgres liczył wynik raz na zapytanie (zalecenie Supabase).

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| profiles | staff (imię i rola, np. „kto utworzył wizytę”) | ✗ (trigger) | ✗ (Edge Function) | ✗ |
| services | staff | admin | admin | admin |
| working_hours | staff | admin | admin | admin |
| clients | staff | staff | staff | admin |
| health_questionnaires | staff | staff | staff | admin |
| appointments | staff | staff | staff | ✗ (anulowanie = UPDATE) |

Użytkownik nie może sam zmienić sobie roli, bo nie ma polityki UPDATE na `profiles`.

### Edge Function `admin-users`
| Metoda | Działanie |
|---|---|
| `GET` | lista kont: profil + e-mail i data ostatniego logowania z Auth + `hasHistory` (czy konto jest zapisane przy wizycie lub wywiadzie) |
| `POST` | załóż konto: e-mail, imię i nazwisko, rola, hasło tymczasowe |
| `PATCH` | zmień rolę albo aktywuj/dezaktywuj konto |
| `DELETE` | usuń konto bez historii |

Każde wywołanie przechodzi te same kroki:
1. Weryfikacja JWT wywołującego (brak lub nieważny → `401`).
2. Sprawdzenie w `profiles`, czy wywołujący to aktywny admin (nie → `403`).
3. Walidacja wejścia schematem Zod (błąd → `400`).
4. Ochrona ostatniego admina: admin nie może odebrać sobie roli ani się dezaktywować, a odebranie roli lub dezaktywacja innego admina przechodzi tylko wtedy, gdy zostaje jeszcze inny aktywny admin (→ `409 last_admin`). Własnego konta nie da się też usunąć (→ `409 last_admin`). Konto z historią → `409 account_in_use`. Istniejący e-mail → `409 email_taken`.
5. Dopiero teraz operacja kluczem `service_role`: `auth.admin.createUser()` (z `app_metadata`), aktualizacja `profiles`, przy dezaktywacji dodatkowo blokada logowania w Auth (`ban_duration`), przy zmianie roli także `app_metadata`, żeby oba miejsca się zgadzały, przy usuwaniu `auth.admin.deleteUser()`.

Odpowiedzi błędów mają postać `{ error: kod }` z tymi samymi kodami co `ApiError` we froncie. Klucz `service_role` funkcja dostaje od Supabase jako zmienną środowiskową, nie ma go w repo.

Klucz `service_role` jest dostępny tylko w środowisku funkcji (sekrety Supabase), nigdy we froncie ani w repo.

## 4. Frontend
### Ekrany i trasy
| Trasa | Rola | Zawartość |
|---|---|---|
| `/login` | public | formularz logowania |
| `/` → `/calendar` | staff | siatka tydzień/dzień, klik w wolny slot → nowa wizyta, klik w wizytę → edycja/anulowanie (wizyty zakończone i anulowane tylko podgląd), przeszłość wyszarzona |
| `/clients` | staff | lista + wyszukiwarka |
| `/clients/:id` | staff | dane kontaktowe, wywiad, historia wizyt |
| `/admin/services` | admin | tabela usług + modal |
| `/admin/hours` | admin | 7 wierszy: dzień, otwarte?, od, do + podgląd tygodnia na żywo i zasady |
| `/admin/users` | admin | lista kont + modal nowego konta, zmiana roli, dezaktywacja, usuwanie |

Wszystkie formularze dodawania i edycji (wizyta, klient, usługa, konto) to okna modalne o jednym wyglądzie (`src/utils/modal.ts`).

**Kalendarz** to własny komponent (siatka CSS, pozycjonowanie wizyt po minutach), a nie FullCalendar. Potrzebujemy tylko widoku tygodnia i dnia z jednym zasobem, a własna siatka jest prosta, w pełni zgodna ze stylem aplikacji i nie wymaga nadpisywania stylów biblioteki.

### Warstwa danych
Widoki nie wołają Supabase bezpośrednio, tylko funkcje z `src/api` (np. `listAppointments`, `createAppointment`), które zwracają typy domenowe z `src/types/domain.ts` i rzucają `ApiError` z kodem domenowym (`slot_taken`, `outside_hours`, …). Na etapie frontendu `src/api` działa w pamięci przeglądarki i odtwarza reguły bazy, a potem dostaje implementację na supabase-js o tych samych sygnaturach. Komponenty się przy tym nie zmieniają.

**Błędy:** formularze pokazują komunikat `ApiError` przy polu lub w oknie. Błędy, których ekran sam nie obsłużył (np. przy wczytywaniu danych), łapie `onErrorCaptured` w `App.vue` i pokazuje toast. Przy `forbidden` aplikacja ponownie pobiera sesję: gdy jej nie ma (wygasła, konto wyłączone), wylogowuje i przenosi do logowania, a gdy zmieniła się tylko rola, wraca do kalendarza. Odpowiedzi, które przyszły za późno (szybkie przełączanie tygodni lub dat), są pomijane.

Guard w Vue Router (`router.beforeEach`): trasy bez `meta.public` wymagają sesji, a bez niej przekierowują do `/login`, a `meta.requiresAdmin` dla nie-admina do `/calendar`. Guard to tylko wygoda UX, a dostęp do danych i tak pilnuje RLS. Nawigacja zależy od roli.

### Styl wizualny
Elegancki, minimalistyczny styl gabinetu beauty: ciepłe tło, złote akcenty, nagłówki wersalikami z rozstrzeleniem, lekko zaokrąglone narożniki i cienkie linie.

| Token | Wartość | Użycie |
|---|---|---|
| `bg` | `#F9F8F7` | tło aplikacji |
| `surface` | `#FFFFFF` | karty, tabele, menu |
| `line` | `#E8E4E0` / pola `#D6D1CA` | obramowania |
| `ink` | `#222325` | nagłówki, główne przyciski |
| `text` / `muted` | `#36373A` / `#6B6C70` | tekst, opisy |
| `gold` | `#C59356` (tekst: `#8A6232`) | akcenty, etykiety sekcji. Czysty `#C59356` ma za słaby kontrast na białym, żeby nadawał się na tekst |
| `beige` / `peach` | `#EAD9C5` / `#F9D5C6` | bloki wizyt w kalendarzu |
| `danger` | `#A3401F`, tło `#F9E3DA` | błędy, anulowanie |

- **Typografia:** Jost z Google Fonts w całej aplikacji (nagłówki, etykiety, przyciski wersalikami, z rozstrzeleniem 1 px na etykietach i przyciskach, 3–4 px w tytułach).
- **Komponenty:** zaokrąglenia 4 px (`rounded-sm`: badge, bloki wizyt), 6 px (`rounded-md`: przyciski, pola, komunikaty) i 8 px (`rounded-lg`: panele, tabele, okna), przyciski główne grafitowe z jasnym tekstem, drugorzędne z obramowaniem, cele dotyku ≥ 44 px.
- **Tokeny w kodzie:** wszystkie kolory, rozmiary tekstu (`text-body`, `text-note`, `text-title`…), rozstrzelenie liter i triki układu (`layout-main`, `split-side`, `grid-cols-hours`) mają nazwy w `src/assets/css/main.css`. W szablonach nie używamy wartości w nawiasach (`text-[#6B6C70]`, `flex-[999_1_560px]`), tylko nazw, np. `text-muted`. Szerokości bierzemy ze skali Tailwinda (`max-w-140` = 560 px). Nowe nazwy rozmiarów tekstu trzeba też dopisać do `twMergeConfig` w `vite.config.ts`, bo Nuxt UI łączy klasy przez tailwind-merge.

- **Wczytywanie danych:** tabele klientów, usług, kont i godzin pracy pokazują kółko wczytywania (klasa `.spinner` w `main.css`, w tabelach przez `TableLoader.vue`). Kalendarz jest wtedy lekko przyciemniony, z kółkiem na środku. Gdy dane się nie wczytają, w ich miejscu jest komunikat.


```
src/
  views/ components/ composables/ layouts/
  router/index.ts         # trasy + guardy (auth, admin)
  api/                    # warstwa danych na supabase-js: plik na obszar (clients.ts, appointments.ts…) + mapowanie błędów (errors.ts)
  lib/supabase.ts         # klient supabase-js (klucz publishable)
  utils/slots.ts          # czysta funkcja: wolne sloty
  utils/names.ts          # nazwa usługi i klienta po id
  utils/schemas.ts        # Zod: walidacja formularzy
  utils/errors.ts         # ApiError i polskie komunikaty błędów
  types/domain.ts         # model domenowy frontu
  types/database.ts       # typy generowane z bazy: npm run db:types (po każdej migracji)
supabase/
  migrations/  seed.sql
  functions/admin-users/  # Edge Function (Deno)
scripts/seed-demo.ts      # konta demo (Auth Admin API) + wizyty demo
docs/
```

### Wolne sloty
`computeFreeSlots(date, workingHours, appointments, durationMin, now, step=15)` to czysta funkcja w TS, która podpowiada terminy w UI. Ostatecznie decyduje baza: przy błędzie `23P01` (exclusion violation) pokazujemy „Termin jest już zajęty” i odświeżamy dane. Błędy z triggera (`P0001` z kodem w komunikacie) mapujemy na polskie komunikaty (`src/api/errors.ts`). Dodatkowo: `23503` → klient albo usługa z wizytami, `23505` na `services_name_unique` → nazwa usługi zajęta, `42501` → brak uprawnień. UPDATE lub DELETE, którego RLS nie przepuściło, nie daje błędu, tylko 0 zmienionych wierszy, więc warstwa `src/api` traktuje 0 wierszy jako brak uprawnień. Wylogowanie w innej karcie albo nieudane odświeżenie sesji (`SIGNED_OUT` z `onAuthStateChange`) przenosi na ekran logowania.

## 5. Weryfikacja
Testy automatyczne są poza zakresem tego zadania, ich plan jest na końcu tego rozdziału. Każdą user story sprawdzamy ręcznie na lokalnym Supabase według kryteriów akceptacji. Kluczowe scenariusze:
- dwie wizyty w tym samym terminie z dwóch kart przeglądarki: druga dostaje „Termin jest już zajęty”, wizyty stykające się (10:00–11:00 i 11:00) przechodzą,
- anulowanie zwalnia termin, wizyty poza godzinami pracy i w przeszłości są odrzucane,
- RLS: zapytanie do API kluczem anon (bez logowania) nie zwraca klientów ani wywiadu, pracownik nie zmieni usług ani swojej roli, dezaktywowany pracownik traci dostęp,
- Edge Function: bez sesji `401`, pracownik `403`, ochrona ostatniego admina, usunięcie konta z historią odrzucone.

**Co dodalibyśmy produkcyjnie:** testy bazy w pgTAP (constraint, trigger, RLS), testy jednostkowe `computeFreeSlots` (zwłaszcza zmiana czasu), testy integracyjne Edge Function i kilka testów E2E kluczowych ścieżek w CI.

## 6. Środowiska i wdrożenie
- **Lokalnie:** `supabase start` (Docker: Postgres, Auth, PostgREST, Edge Function, Studio) i `npm run dev` (Vite). Migracje i seed z repo.
- **Produkcja:**
  - Supabase Cloud: `supabase db push --remote` (migracje), `supabase functions deploy admin-users`.
  - Vercel: build `vite build` jako pliki statyczne, rewrite wszystkich tras do `index.html` (SPA), env `VITE_SUPABASE_URL` i `VITE_SUPABASE_PUBLISHABLE_KEY`. Klucz publishable jest publiczny z założenia, a dostęp do danych chroni RLS.
- **Seed:**
  - `seed.sql`: 7 usług (jedna wyłączona), godziny pon–pt 9–18 i sob 9–14, 12 fikcyjnych klientów, 10 z nich z wywiadem, oraz funkcja `seed_demo_appointments`.
  - `scripts/seed-demo.ts` (`npm run seed:demo`, a całość od zera: `npm run db:reset`): konta demo `admin@demo.local` i `pracownik@demo.local` przez Auth Admin API (imię i rola w `app_metadata`), potem wywołanie `seed_demo_appointments`: 25 wizyt względem bieżącego tygodnia, w tym historia z przeszłości i 2 anulowane, z `created_by` ustawionym na konta demo. Skrypt jest idempotentny. Lokalnie bierze adres i klucz z `supabase status`, w chmurze ze zmiennych `SUPABASE_URL` i `SUPABASE_SECRET_KEY`, a hasła z `DEMO_ADMIN_PASSWORD` i `DEMO_EMPLOYEE_PASSWORD` (tam wymagane; domyślne `demo1234` działa tylko lokalnie). Bez ręcznych wpisów do `auth.users`.

### Pierwsze wdrożenie krok po kroku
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

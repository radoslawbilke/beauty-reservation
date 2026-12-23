# 01. Wymagania

Status: **zatwierdzone** · Ostatnia aktualizacja: 2026-12-21

## 1. Cel
Prosta aplikacja webowa do obsługi rezerwacji w **jednym gabinecie** kosmetycznym. Używamy wyłącznie danych fikcyjnych.

## 2. Role
| Rola | Opis |
|---|---|
| **Administrator** | Konfiguruje gabinet (usługi, godziny pracy) i zarządza kontami pracowników. Ma też wszystkie uprawnienia pracownika. |
| **Pracownik** | Obsługuje kalendarz, rezerwacje i karty klientów. |
| Niezalogowany | Widzi tylko ekran logowania. |

Konta zakłada administrator w aplikacji (US-09). Pierwsze konta demo powstają skryptem seedującym. Rejestracji publicznej nie ma.

## 3. User stories i kryteria akceptacji

### US-01 Logowanie
Jako użytkownik loguję się e-mailem i hasłem, żeby dostać się do aplikacji.
- AC1: Każda trasa poza `/login` wymaga zalogowania i bez sesji przekierowuje do `/login`.
- AC2: Błędne dane pokazują komunikat i nie zdradzają, czy konto istnieje.
- AC3: Wylogowanie czyści sesję.

### US-02 Zarządzanie usługami (admin)
Jako administrator dodaję, edytuję, dezaktywuję i usuwam usługi (nazwa, czas trwania, cena).
- AC1: Nazwa jest wymagana. Czas trwania to wielokrotność 15 min (od 15 do 480). Cena ≥ 0 PLN z 2 miejscami po przecinku.
- AC2: Usunąć można tylko usługę bez wizyt (także anulowanych), po potwierdzeniu. Usługę z wizytami można tylko dezaktywować (`is_active = false`), więc przycisk „Usuń” jest przy niej nieaktywny, z powodem w dymku po najechaniu. Historia wizyt zostaje.
- AC3: Pracownik widzi listę usług, ale nie może jej zmieniać (wymuszone w bazie przez RLS, nie tylko w UI).

### US-03 Godziny pracy (admin)
Jako administrator ustawiam godziny otwarcia dla każdego dnia tygodnia.
- AC1: Każdy dzień ma jeden przedział `od–do` (od < do) albo jest zamknięty.
- AC2: Zmiana godzin nie usuwa istniejących wizyt. Nowe i edytowane wizyty muszą się mieścić w aktualnych godzinach.

### US-04 Kalendarz (pracownik, admin)
Jako pracownik widzę kalendarz tygodniowy z wizytami i godzinami pracy.
- AC1: Widok tygodnia i dnia, nawigacja poprzedni/następny/dziś.
- AC2: Godziny poza pracą są wyszarzone i nie da się w nie kliknąć.
- AC3: Wizyta pokazuje godzinę, usługę i klienta. Anulowane są domyślnie ukryte (przełącznik „pokaż anulowane”).

### US-05 Dodanie rezerwacji
Jako pracownik dodaję rezerwację klienta na wolny termin.
- AC1: Wybieram klienta (wyszukiwarka albo szybkie dodanie nowego), usługę i godzinę startu. Koniec liczy się z czasu trwania usługi.
- AC2: Formularz podpowiada tylko wolne sloty (krok 15 min, wymuszony też w bazie), w których cała usługa mieści się w godzinach pracy.
- AC3: Nie można rezerwować w przeszłości.

### US-06 Brak podwójnej rezerwacji (wymaganie krytyczne)
- AC1: Dwie aktywne wizyty nie mogą się nakładać w czasie (przedziały półotwarte `[start, koniec)`, więc wizyta 10:00–11:00 i następna o 11:00 są OK).
- AC2: Gwarancję daje **baza danych** (exclusion constraint), więc działa też przy dwóch równoczesnych zapisach (race condition).
- AC3: Przy konflikcie użytkownik widzi czytelny komunikat „Termin jest już zajęty”, a kalendarz się odświeża.

### US-07 Edycja i anulowanie wizyty
Jako pracownik edytuję (klient, usługa, termin, notatka) i anuluję wizyty.
- AC1: Edycja podlega tym samym regułom co dodanie (US-05, US-06).
- AC2: Anulowanie zmienia status na `cancelled` i podaje opcjonalny powód. Rekord nie jest kasowany, a termin od razu się zwalnia.
- AC3: Anulowanej wizyty nie da się edytować.
- AC4: Zapisujemy, kto i kiedy utworzył lub ostatnio zmienił wizytę.
- AC5: Anulowanie wymaga potwierdzenia w osobnym oknie, bo nie da się go cofnąć. Wizyty, które już się odbyły, są tylko do podglądu (pilnuje tego też baza).

### US-08 Karta klienta
Jako pracownik zakładam i edytuję kartę klienta z danymi kontaktowymi i wywiadem zdrowotnym.
- AC1: Dane: imię, nazwisko (wymagane), telefon, e-mail (przynajmniej jedno z nich wymagane), notatka. W pole telefonu można wpisać tylko cyfry, a format e-maila jest sprawdzany przy zapisie.
- AC2: Wywiad zdrowotny, 5 pytań:
  1. Czy ma Pan/Pani alergie (np. na kosmetyki, lateks, leki)? *tak/nie + uwagi*
  2. Czy przyjmuje Pan/Pani na stałe leki? *tak/nie + uwagi*
  3. Czy choruje Pan/Pani przewlekle (np. cukrzyca, choroby serca, epilepsja)? *tak/nie + uwagi*
  4. Czy jest Pani w ciąży lub karmi piersią? *tak/nie/nie dotyczy + uwagi*
  5. Czy w miejscu zabiegu są zmiany skórne, stany zapalne lub świeże blizny? *tak/nie + uwagi*

  Pole uwag przy każdym pytaniu jest opcjonalne i dostępne przy każdej odpowiedzi. Na końcu jest pole „Inne informacje” (do 2000 znaków), np. na przebyte zabiegi i przeciwwskazania spoza listy.
- AC3: Karta i wywiad są dostępne **tylko dla zalogowanych pracowników i adminów**. RLS blokuje każdy dostęp anonimowy, także bezpośrednio przez API Supabase.
- AC4: Na karcie widać historię wizyt klienta.
- AC5: Data ostatniej aktualizacji wywiadu jest widoczna.
- AC6: Usunąć klienta może tylko admin i tylko wtedy, gdy klient nie ma żadnych wizyt (także anulowanych). Usunięcie kasuje też jego wywiad. Klienta z wizytami nie da się usunąć, a UI pokazuje komunikat z wyjaśnieniem.

### US-09 Konta pracowników (admin)
Jako administrator zakładam konta pracowników, zmieniam ich role, dezaktywuję i usuwam konta, żeby nie robić tego w panelu Supabase.
- AC1: Lista kont pokazuje imię i nazwisko, e-mail, rolę, status (aktywne/nieaktywne) i datę ostatniego logowania.
- AC2: Nowe konto: e-mail (unikalny), imię i nazwisko, rola, hasło tymczasowe (min. 8 znaków), które admin przekazuje pracownikowi. Wysyłki e-maili nie ma.
- AC3: Admin zmienia rolę (pracownik ↔ admin) oraz dezaktywuje i ponownie aktywuje konto. Dezaktywowany użytkownik nie może się zalogować i od razu traci dostęp do danych, nawet z aktywną sesją.
- AC4: Admin nie może odebrać roli, dezaktywować ani usunąć samego siebie, więc w systemie zawsze jest aktywny administrator.
- AC5: Operacje wykonuje serwer (Edge Function), a klucz `service_role` nigdy nie trafia do przeglądarki. Wywołanie bez sesji kończy się błędem `401`, a przez pracownika błędem `403`.
- AC6: Usunąć można tylko konto bez historii, czyli niezapisane przy żadnej wizycie ani wywiadzie (kto utworzył lub zmienił), po potwierdzeniu. Konto z historią można tylko dezaktywować, więc przycisk „Usuń” jest przy nim nieaktywny, z powodem w dymku po najechaniu.

## 4. Macierz uprawnień
| Zasób | Admin | Pracownik | Anon |
|---|---|---|---|
| Usługi | CRUD (bez twardego usuwania używanych) | odczyt | ✗ |
| Godziny pracy | CRUD | odczyt | ✗ |
| Klienci + wywiad | CRUD | odczyt, dodanie, edycja | ✗ |
| Wizyty | odczyt, dodanie, edycja, anulowanie | odczyt, dodanie, edycja, anulowanie | ✗ |
| Profile / role | odczyt wszystkich | odczyt (imię i rola, np. przy wizycie) | ✗ |
| Konta pracowników | zakładanie, zmiana roli, (de)aktywacja, usuwanie kont bez historii (przez Edge Function) | ✗ | ✗ |

## 5. Wymagania niefunkcjonalne
- **Bezpieczeństwo:** autoryzacja wymuszona w Postgresie (RLS) jako jedyne źródło prawdy, guardy tras w UI to tylko wygoda. Klucz `service_role` istnieje wyłącznie po stronie serwera (Edge Function) i nigdy nie trafia do przeglądarki.
- **Integralność:** reguły biznesowe (konflikty, godziny pracy, koniec wizyty) siedzą w bazie.
- **Strefa czasowa:** gabinet działa w `Europe/Warsaw`, zapis w `timestamptz` (UTC).
- **RODO:** wywiad zdrowotny to dane szczególnej kategorii. W demo są tylko dane fikcyjne, a w README opisujemy, co trzeba by dodać produkcyjnie (zgody, retencja, audyt odczytów).
- **UX:** responsywność (tablet w recepcji), język polski.
- **Jakość:** TypeScript strict, lint i typecheck. Testy automatyczne są poza zakresem (plan na produkcję: [02-architecture.md](02-architecture.md#5-weryfikacja)), a każdą user story sprawdzamy ręcznie według kryteriów akceptacji.

## 6. Poza zakresem (świadomie)
Wielu pracowników jako osobne zasoby, przerwy w ciągu dnia i dni wolne/święta, powiadomienia SMS/e-mail, rezerwacja przez klienta, płatności, reset hasła i zaproszenia e-mailem.

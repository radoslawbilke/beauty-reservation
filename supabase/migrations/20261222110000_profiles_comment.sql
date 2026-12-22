-- T5.6 Opis tabeli profiles po dodaniu usuwania kont (tylko komentarz, bez zmian w danych i schemacie).
comment on table public.profiles is
  'Pracownicy i administratorzy. Wiersz zakłada trigger na auth.users, zmienia go tylko Edge Function admin-users. Usunąć można tylko konto bez historii (FK restrict z wizyt i wywiadów), pozostałe dezaktywujemy.';

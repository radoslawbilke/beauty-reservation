// Warstwa danych: jedyny katalog, który rozmawia z Supabase. Widoki wołają tylko te funkcje
// i dostają typy domenowe (camelCase) albo ApiError z kodem domenowym.
//
// Reguły biznesowe pilnuje baza (constraint, trigger appointments_before_write, RLS), więc tu
// nie ma walidacji terminów ani uprawnień: jest tylko mapowanie danych i błędów.
export * from './auth'
export * from './services'
export * from './workingHours'
export * from './clients'
export * from './questionnaires'
export * from './appointments'
export * from './profiles'
export * from './accounts'

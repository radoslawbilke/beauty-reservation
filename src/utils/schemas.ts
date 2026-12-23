import { z } from 'zod'

export const clientSchema = z
  .object({
    firstName: z.string().trim().min(1, 'Podaj imię.'),
    lastName: z.string().trim().min(1, 'Podaj nazwisko.'),
    // Pole wpuszcza same cyfry; spacje, „-” i „+” mogą mieć numery zapisane wcześniej.
    phone: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[+\d][\d -]{6,24}$/.test(v), 'Nieprawidłowy numer telefonu.'),
    email: z
      .string()
      .trim()
      .refine((v) => v === '' || z.email().safeParse(v).success, 'Nieprawidłowy e-mail.'),
    notes: z.string().trim(),
  })
  .refine((c) => c.phone !== '' || c.email !== '', {
    message: 'Podaj telefon lub e-mail (przynajmniej jedno).',
    path: ['phone'],
  })

export const serviceSchema = z.object({
  name: z.string().trim().min(1, 'Podaj nazwę usługi.'),
  durationMinutes: z
    .number({ error: 'Podaj czas w minutach.' })
    .int('Podaj pełne minuty.')
    .min(15, 'Czas musi być wielokrotnością 15 minut (15–480).')
    .max(480, 'Czas musi być wielokrotnością 15 minut (15–480).')
    .refine((v) => v % 15 === 0, 'Czas musi być wielokrotnością 15 minut (15–480).'),
  price: z
    .number({ error: 'Podaj cenę.' })
    .min(0, 'Cena nie może być ujemna.')
    // porównanie z tolerancją: 19.99 * 100 to w liczbach zmiennoprzecinkowych 1998.9999…
    .refine(
      (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
      'Cena może mieć najwyżej 2 miejsca po przecinku.',
    ),
  isActive: z.boolean(),
})

export const newUserSchema = z.object({
  fullName: z.string().trim().min(1, 'Podaj imię i nazwisko.'),
  email: z.email('Nieprawidłowy e-mail.'),
  role: z.enum(['admin', 'employee']),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków.'),
})

/** Pierwszy błąd dla każdego pola: { pole: komunikat } */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_')
    out[key] ??= issue.message
  }
  return out
}

/** „250,00” albo „250.5” → liczba */
export function parseDecimal(v: string): number {
  return Number(v.replace(/\s/g, '').replace(',', '.'))
}

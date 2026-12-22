import type { Client, Service } from '@/types/domain'

// Nazwy do wyświetlenia na podstawie id zapisanych w wizycie.

export const fullName = (c: Pick<Client, 'firstName' | 'lastName'>) =>
  `${c.firstName} ${c.lastName}`

export const serviceNameById = (services: Service[], id: string) =>
  services.find((s) => s.id === id)?.name ?? '—'

/** Pusty tekst, gdy klienta nie ma na liście. */
export function clientNameById(clients: Client[], id: string | undefined): string {
  const client = clients.find((c) => c.id === id)
  return client ? fullName(client) : ''
}

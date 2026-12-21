import type { Appointment, WorkingHours } from '@/types/domain'
import { addMinutes, atTime, minutesToTime, timeToMinutes, weekday } from './dates'

type Busy = Pick<Appointment, 'startAt' | 'endAt' | 'status'>

/**
 * Wolne godziny rozpoczęcia (krok `step` min), w których cała usługa mieści się w godzinach pracy,
 * nie nachodzi na aktywną wizytę i nie zaczyna się w przeszłości.
 * To tylko podpowiedź dla UI: ostatecznie o konflikcie decyduje baza (exclusion constraint).
 */
export function computeFreeSlots(
  day: Date,
  hours: WorkingHours[],
  appointments: Busy[],
  durationMin: number,
  now: Date,
  step = 15,
): string[] {
  const wh = hours.find((h) => h.weekday === weekday(day))
  if (!wh?.opensAt || !wh.closesAt || durationMin <= 0) return []

  const busy = appointments
    .filter((a) => a.status === 'booked')
    .map((a) => [new Date(a.startAt).getTime(), new Date(a.endAt).getTime()] as const)

  const slots: string[] = []
  const open = timeToMinutes(wh.opensAt)
  const close = timeToMinutes(wh.closesAt)
  for (let t = open; t + durationMin <= close; t += step) {
    const time = minutesToTime(t)
    const start = atTime(day, time)
    if (start < now) continue
    const s = start.getTime()
    const e = addMinutes(start, durationMin).getTime()
    // przedziały półotwarte [start, end): wizyty stykające się nie kolidują
    if (busy.some(([bs, be]) => s < be && e > bs)) continue
    slots.push(time)
  }
  return slots
}

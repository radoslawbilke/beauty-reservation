// Daty w czasie lokalnym przeglądarki (gabinet działa w Europe/Warsaw).

export const DAY_NAMES = [
  'Poniedziałek',
  'Wtorek',
  'Środa',
  'Czwartek',
  'Piątek',
  'Sobota',
  'Niedziela',
]
export const DAY_SHORT = ['PON', 'WT', 'ŚR', 'CZW', 'PT', 'SOB', 'NIEDZ']

/** 1 = poniedziałek … 7 = niedziela */
export function weekday(d: Date): number {
  return ((d.getDay() + 6) % 7) + 1
}

export function startOfDay(d: Date): Date {
  const r = new Date(d)
  r.setHours(0, 0, 0, 0)
  return r
}

export function startOfWeek(d: Date): Date {
  return addDays(startOfDay(d), -(weekday(d) - 1))
}

export function addDays(d: Date, days: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + days)
  return r
}

export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000)
}

/** 'YYYY-MM-DD' w czasie lokalnym */
export function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromDateKey(key: string): Date {
  const [y = 0, m = 1, d = 1] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** 'HH:MM' → minuty od północy */
export function timeToMinutes(t: string): number {
  const [h = 0, m = 0] = t.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/** Data dnia + 'HH:MM' → Date */
export function atTime(day: Date, time: string): Date {
  return addMinutes(startOfDay(day), timeToMinutes(time))
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes()
}

export function sameDay(a: Date, b: Date): boolean {
  return toDateKey(a) === toDateKey(b)
}

const fmtTime = new Intl.DateTimeFormat('pl-PL', { hour: 'numeric', minute: '2-digit' })
const fmtDate = new Intl.DateTimeFormat('pl-PL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const fmtShortDay = new Intl.DateTimeFormat('pl-PL', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
})
const fmtMonthDay = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export const formatTime = (iso: string | Date) => fmtTime.format(new Date(iso))
export const formatDate = (iso: string | Date) => fmtDate.format(new Date(iso))
export const formatDateTime = (iso: string | Date) => `${formatDate(iso)} ${formatTime(iso)}`
export const formatShortDay = (iso: string | Date) => fmtShortDay.format(new Date(iso))
export const formatLongDate = (iso: string | Date) => fmtMonthDay.format(new Date(iso))

/** „11–17 stycznia 2027” albo „29 grudnia 2026 – 4 stycznia 2027” */
export function formatRange(from: Date, to: Date): string {
  if (from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()) {
    return `${from.getDate()}–${fmtMonthDay.format(to)}`
  }
  return `${fmtMonthDay.format(from)} – ${fmtMonthDay.format(to)}`
}

export function formatSpan(startIso: string, endIso: string): string {
  return `${formatTime(startIso)}–${formatTime(endIso)}`
}

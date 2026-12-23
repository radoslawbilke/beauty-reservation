<template>
  <header class="flex flex-col gap-1.5">
    <h1 class="page-title">Godziny pracy</h1>
    <div class="text-base text-muted">
      Jeden przedział na dzień. Wizyty można umawiać tylko w tych godzinach.
    </div>
  </header>

  <div class="flex flex-wrap items-start gap-6">
    <form
      class="panel flex min-w-0 layout-main flex-col overflow-hidden"
      novalidate
      @submit.prevent="save"
    >
      <div class="hidden grid-cols-hours gap-4 border-b border-line bg-paper px-6 py-3.5 sm:grid">
        <span class="lbl !text-tag !text-muted">Dzień</span>
        <span class="lbl !text-tag !text-muted">Otwarte</span>
        <span class="lbl !text-tag !text-muted">Od</span>
        <span class="lbl !text-tag !text-muted">Do</span>
      </div>
      <div
        v-if="loadState !== 'ready'"
        class="border-b border-line-soft px-6 py-10 text-center text-body text-muted"
      >
        <template v-if="loadState === 'failed'"
          >Nie udało się wczytać danych. Odśwież stronę.</template
        >
        <span v-else class="spinner" role="status" aria-label="Wczytywanie danych"></span>
      </div>
      <div
        v-for="r in rows"
        :key="r.weekday"
        class="grid grid-cols-2 items-center gap-3 border-b border-line-soft px-6 py-3 sm:grid-cols-hours sm:gap-4"
      >
        <span class="text-base font-medium text-ink">{{ DAY_NAMES[r.weekday - 1] }}</span>
        <label class="flex min-h-11 items-center gap-2 text-body">
          <input v-model="r.open" type="checkbox" class="size-4.5 accent-ink" />
          {{ r.open ? 'Tak' : 'Nie' }}
        </label>
        <input
          v-model="r.from"
          class="fld"
          type="time"
          v-picker
          step="900"
          :disabled="!r.open"
          :aria-label="DAY_NAMES[r.weekday - 1] + ', od'"
          :aria-invalid="invalid.includes(r)"
        />
        <input
          v-model="r.to"
          class="fld"
          type="time"
          v-picker
          step="900"
          :disabled="!r.open"
          :aria-label="DAY_NAMES[r.weekday - 1] + ', do'"
          :aria-invalid="invalid.includes(r)"
        />
      </div>
      <div class="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <span class="text-sm" :class="invalid.length ? 'text-danger' : 'text-muted'">
          <template v-if="loadState !== 'ready'"></template>
          <template v-else-if="invalid.length"
            >Godzina zamknięcia musi być późniejsza niż otwarcia.</template
          >
          <template v-else-if="dirty">Masz niezapisane zmiany.</template>
          <template v-else>Wszystkie zmiany są zapisane.</template>
        </span>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="loadState !== 'ready' || saving || !!invalid.length"
        >
          Zapisz godziny
        </button>
      </div>
    </form>

    <aside class="flex split-side flex-col gap-6">
      <section class="panel flex flex-col gap-5 p-7">
        <div class="flex flex-col gap-1">
          <h2 class="section-title">Tydzień w skrócie</h2>
          <p class="m-0 text-sm text-muted">
            Podgląd zmienia się na bieżąco, jeszcze przed zapisem.
          </p>
        </div>

        <div v-if="loadState === 'ready'" class="flex gap-6">
          <div class="flex flex-col">
            <span class="font-display text-stat font-light text-ink">{{ totals.label }}</span>
            <span class="text-note text-muted">otwarte w tygodniu</span>
          </div>
          <div class="flex flex-col">
            <span class="font-display text-stat font-light text-ink">{{ totals.days }}</span>
            <span class="text-note text-muted">dni pracy</span>
          </div>
        </div>

        <div
          v-if="loadState === 'ready'"
          class="flex flex-col gap-2.5"
          aria-label="Godziny otwarcia w tygodniu"
        >
          <div v-for="r in rows" :key="r.weekday" class="grid grid-cols-day-bar items-center gap-3">
            <span class="font-display text-tag font-semibold tracking-caps text-muted">{{
              DAY_SHORT[r.weekday - 1]
            }}</span>
            <div class="relative h-7 overflow-hidden rounded-sm bg-sand">
              <div
                v-if="valid(r)"
                class="absolute inset-y-0 flex items-center justify-center overflow-hidden rounded-sm bg-beige text-xs whitespace-nowrap text-ink"
                :style="{
                  left: pct(timeToMinutes(r.from)) + '%',
                  width: pct(timeToMinutes(r.to)) - pct(timeToMinutes(r.from)) + '%',
                }"
              >
                {{ short(r.from) }}–{{ short(r.to) }}
              </div>
              <div
                v-else
                class="hatch absolute inset-0 flex items-center justify-center font-display text-micro font-semibold tracking-caps text-muted uppercase"
              >
                {{ r.open ? 'Błąd godzin' : 'Zamknięte' }}
              </div>
            </div>
          </div>
          <div class="grid grid-cols-day-bar gap-3">
            <span></span>
            <div class="relative h-4 text-caption text-muted">
              <span
                v-for="t in scale.ticks"
                :key="t"
                class="absolute -translate-x-1/2"
                :style="{ left: pct(t) + '%' }"
                >{{ short(minutesToTime(t)) }}</span
              >
            </div>
          </div>
        </div>
      </section>

      <section class="panel flex flex-col gap-3 p-7">
        <h2 class="section-title">Zasady</h2>
        <ul class="m-0 flex flex-col gap-2 pl-4 text-sm leading-normal text-ink-soft">
          <li>Każdy dzień ma jeden przedział godzin. Przerw w ciągu dnia nie obsługujemy.</li>
          <li>Nowe i przenoszone wizyty muszą się w całości mieścić w godzinach pracy.</li>
          <li>Skrócenie godzin nie odwołuje już umówionych wizyt.</li>
          <li>
            Jednorazowych dni wolnych i świąt na razie nie obsługujemy: odznaczenie „Otwarte” zamyka
            dany dzień w każdym tygodniu.
          </li>
        </ul>
      </section>

      <div v-if="outside.length" role="status" class="alert-warn flex flex-col gap-2">
        <strong class="font-display text-xs tracking-caps uppercase">
          {{ outside.length }}
          {{ outside.length === 1 ? 'umówiona wizyta wypada' : 'umówione wizyty wypadają' }}
          poza tymi godzinami
        </strong>
        <ul class="m-0 flex list-none flex-col gap-1 p-0">
          <li v-for="a in outside" :key="a.id">{{ describe(a) }}</li>
        </ul>
        <span>
          {{
            dirty
              ? `Po zapisie ${outside.length === 1 ? 'ta wizyta zostanie' : 'te wizyty zostaną'} w kalendarzu, ale w godzinach, gdy gabinet będzie zamknięty.`
              : `${outside.length === 1 ? 'Wizyta została' : 'Wizyty zostały'} w kalendarzu, ale w godzinach, gdy gabinet jest zamknięty.`
          }}
          <RouterLink :to="{ name: 'calendar' }" class="text-gold-700"
            >{{ outside.length === 1 ? 'Przenieś lub anuluj ją' : 'Przenieś lub anuluj je' }} w
            kalendarzu</RouterLink
          >.
        </span>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import * as api from '@/api'
import type { Appointment, Client, Service, WorkingHours } from '@/types/domain'
import {
  DAY_NAMES,
  DAY_SHORT,
  addDays,
  formatShortDay,
  formatSpan,
  minutesOfDay,
  minutesToTime,
  timeToMinutes,
  weekday,
} from '@/utils/dates'
import { errorMessage } from '@/utils/errors'
import { clientNameById, serviceNameById } from '@/utils/names'

interface Row {
  weekday: number
  open: boolean
  from: string
  to: string
}

const toast = useToast()
const rows = ref<Row[]>([])
const loadState = ref<'loading' | 'ready' | 'failed'>('loading')
const saving = ref(false)
const upcoming = ref<Appointment[]>([])
const services = ref<Service[]>([])
const clients = ref<Client[]>([])
const saved = ref('')

onMounted(async () => {
  let hours: WorkingHours[]
  try {
    hours = await api.listWorkingHours()
  } catch (e) {
    loadState.value = 'failed'
    throw e // toast pokazuje App.vue
  }
  rows.value = hours.map((h) => ({
    weekday: h.weekday,
    open: !!h.opensAt,
    from: h.opensAt ?? '09:00',
    to: h.closesAt ?? '17:00',
  }))
  saved.value = JSON.stringify(rows.value)
  loadState.value = 'ready'
  const now = new Date()
  ;[services.value, clients.value, upcoming.value] = await Promise.all([
    api.listServices(),
    api.listClients(),
    api.listAppointments(now, addDays(now, 365)),
  ])
})

const invalid = computed(() =>
  rows.value.filter(
    (r) => r.open && (!r.from || !r.to || timeToMinutes(r.from) >= timeToMinutes(r.to)),
  ),
)

async function save() {
  if (invalid.value.length) return
  saving.value = true
  try {
    const hours: WorkingHours[] = rows.value.map((r) => ({
      weekday: r.weekday,
      opensAt: r.open ? r.from : null,
      closesAt: r.open ? r.to : null,
    }))
    await api.saveWorkingHours(hours)
    saved.value = JSON.stringify(rows.value)
    toast.add({ title: 'Zapisano godziny pracy', color: 'success' })
  } catch (e) {
    toast.add({ title: errorMessage(e), color: 'error' })
  } finally {
    saving.value = false
  }
}

/**
 * Umówione wizyty, które przy godzinach z formularza wypadają poza godzinami pracy.
 * Liczone na żywo, więc widać je jeszcze przed zapisem. Zapis ich nie usuwa ani nie przesuwa.
 */
const outside = computed(() =>
  upcoming.value.filter((a) => {
    if (a.status !== 'booked') return false
    const s = new Date(a.startAt)
    const r = rows.value.find((x) => x.weekday === weekday(s))
    if (!r || !valid(r)) return !r?.open
    return (
      minutesOfDay(s) < timeToMinutes(r.from) ||
      minutesOfDay(new Date(a.endAt)) > timeToMinutes(r.to)
    )
  }),
)

const dirty = computed(() => !!saved.value && JSON.stringify(rows.value) !== saved.value)

// ---------- podgląd tygodnia (na żywo, przed zapisem) ----------
const valid = (r: Row) =>
  r.open && !!r.from && !!r.to && timeToMinutes(r.from) < timeToMinutes(r.to)

const scale = computed(() => {
  const open = rows.value.filter(valid)
  const from = Math.min(8 * 60, ...open.map((r) => timeToMinutes(r.from)))
  const to = Math.max(20 * 60, ...open.map((r) => timeToMinutes(r.to)))
  const start = Math.floor(from / 60) * 60
  const end = Math.ceil(to / 60) * 60
  const ticks: number[] = []
  for (let m = start; m <= end; m += 180) ticks.push(m)
  return { start, end, ticks }
})
const pct = (m: number) => ((m - scale.value.start) / (scale.value.end - scale.value.start)) * 100

const totals = computed(() => {
  const open = rows.value.filter(valid)
  const minutes = open.reduce((sum, r) => sum + timeToMinutes(r.to) - timeToMinutes(r.from), 0)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return { days: open.length, label: m ? `${h} h ${m} min` : `${h} h` }
})
const short = (t: string) => t.replace(/^0/, '')

const describe = (a: Appointment) => {
  const service = serviceNameById(services.value, a.serviceId)
  const client = clientNameById(clients.value, a.clientId)
  return `${formatShortDay(a.startAt)}, ${formatSpan(a.startAt, a.endAt)}, ${service}${client ? ` (${client})` : ''}`
}
</script>

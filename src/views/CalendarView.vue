<template>
  <header class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1.5">
      <h1 class="page-title">Kalendarz</h1>
      <div class="text-base text-muted">{{ rangeLabel }}</div>
    </div>
    <button type="button" class="btn btn-primary" @click="openNew()">+ Nowa wizyta</button>
  </header>

  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex gap-2">
      <button
        type="button"
        class="btn btn-outline btn-sm w-11 !px-0 text-lg"
        :aria-label="view === 'week' ? 'Poprzedni tydzień' : 'Poprzedni dzień'"
        @click="move(-1)"
      >
        ‹
      </button>
      <button type="button" class="btn btn-outline btn-sm" @click="today">Dziś</button>
      <button
        type="button"
        class="btn btn-outline btn-sm w-11 !px-0 text-lg"
        :aria-label="view === 'week' ? 'Następny tydzień' : 'Następny dzień'"
        @click="move(1)"
      >
        ›
      </button>
    </div>
    <div class="flex flex-wrap items-center gap-5">
      <label class="flex min-h-11 items-center gap-2 text-body">
        <input v-model="showCancelled" type="checkbox" class="size-4.5 accent-ink" />
        Pokaż anulowane
      </label>
      <div class="flex" role="group" aria-label="Widok">
        <button
          type="button"
          class="btn btn-sm rounded-r-none"
          :class="view === 'day' ? 'btn-primary' : 'btn-outline !border-line-strong'"
          :aria-pressed="view === 'day'"
          @click="view = 'day'"
        >
          Dzień
        </button>
        <button
          type="button"
          class="btn btn-sm rounded-l-none"
          :class="view === 'week' ? 'btn-primary' : 'btn-outline !border-line-strong'"
          :aria-pressed="view === 'week'"
          @click="view = 'week'"
        >
          Tydzień
        </button>
      </div>
    </div>
  </div>

  <div class="relative" :aria-busy="overlay === 'loading'">
    <div class="overflow-x-auto rounded-lg border border-line bg-white">
      <div
        class="grid"
        :style="{
          gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))`,
          minWidth: view === 'week' ? '860px' : '0',
        }"
      >
        <!-- nagłówki dni -->
        <div class="h-14 border-b border-line"></div>
        <div
          v-for="d in days"
          :key="'h' + toDateKey(d)"
          class="flex h-14 flex-col items-center justify-center border-l border-line"
          :class="isToday(d) ? 'border-b-2 !border-b-gold-500 bg-ivory' : 'border-b'"
        >
          <span
            class="font-display text-tag font-semibold tracking-caps"
            :class="isToday(d) ? 'text-gold-700' : 'text-muted'"
            >{{ DAY_SHORT[weekday(d) - 1] }}</span
          >
          <span class="text-lg text-ink" :class="{ 'font-semibold': isToday(d) }">{{
            d.getDate()
          }}</span>
        </div>

        <!-- oś godzin -->
        <div class="flex flex-col text-xs text-muted">
          <div
            v-for="h in hourLabels"
            :key="h"
            class="box-border pt-1 pr-2 text-right"
            :style="{ height: HOUR_PX + 'px' }"
          >
            {{ h }}
          </div>
        </div>

        <!-- kolumny dni -->
        <div
          v-for="d in days"
          :key="toDateKey(d)"
          class="relative cursor-pointer border-l border-line"
          :style="{
            height: gridHeight + 'px',
            background: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR_PX - 1}px, var(--color-line-soft) ${HOUR_PX - 1}px ${HOUR_PX}px)`,
          }"
          @click.self="onColumnClick(d, $event)"
        >
          <template v-if="hoursFor(d)">
            <div
              v-if="hoursFor(d)!.open > gridStart"
              class="hatch absolute inset-x-0 top-0 cursor-not-allowed"
              title="Poza godzinami pracy"
              :style="{ height: px(hoursFor(d)!.open - gridStart) + 'px' }"
              @click="notBookable('closed')"
            ></div>
            <div
              v-if="hoursFor(d)!.close < gridEnd"
              class="hatch absolute inset-x-0 bottom-0 cursor-not-allowed"
              title="Poza godzinami pracy"
              :style="{ top: px(hoursFor(d)!.close - gridStart) + 'px' }"
              @click="notBookable('closed')"
            ></div>
          </template>
          <div
            v-else-if="referenceState === 'ready'"
            class="hatch absolute inset-0 flex cursor-not-allowed items-center justify-center"
            title="Gabinet zamknięty"
            @click="notBookable('closed')"
          >
            <span
              class="rounded-sm bg-white px-2.5 py-1.5 font-display text-tag font-semibold tracking-caps text-muted uppercase"
              >Zamknięte</span
            >
          </div>

          <div
            v-if="pastUntil(d) > gridStart"
            class="past absolute inset-x-0 top-0 z-1 cursor-not-allowed"
            title="Ten termin już minął"
            :style="{ height: px(pastUntil(d) - gridStart) + 'px' }"
            @click="notBookable('past')"
          ></div>
          <div
            v-if="isToday(d) && pastUntil(d) > gridStart && pastUntil(d) < gridEnd"
            class="pointer-events-none absolute inset-x-0 z-1 h-0.5 bg-gold-500"
            :style="{ top: px(pastUntil(d) - gridStart) - 1 + 'px' }"
            aria-hidden="true"
          ></div>

          <button
            v-for="ev in eventsFor(d)"
            :key="ev.a.id"
            type="button"
            class="ev absolute z-2 box-border cursor-pointer overflow-hidden rounded-sm px-2 py-0.5 text-left text-ink"
            :class="[
              ev.a.status === 'cancelled'
                ? 'bg-line-soft text-faint line-through'
                : ev.short
                  ? 'bg-peach'
                  : 'bg-beige',
              { 'opacity-55': ev.past },
            ]"
            :style="{
              top: ev.top + 2 + 'px',
              height: ev.height - 4 + 'px',
              left: ev.left,
              width: ev.width,
            }"
            :aria-label="ev.label"
            @click="openEdit(ev.a)"
          >
            <div v-if="ev.height >= 48" class="text-xs leading-none text-cocoa">
              {{ formatSpan(ev.a.startAt, ev.a.endAt) }}
            </div>
            <div class="text-sm leading-tight font-semibold">
              {{ ev.height < 48 ? `${formatTime(ev.a.startAt)} ` : ''
              }}{{ serviceName(ev.a.serviceId) }}
            </div>
            <div v-if="ev.height >= 72" class="truncate text-note">
              {{ clientName(ev.a.clientId) }}
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- poza przewijanym kontenerem, więc loader jest na środku także na wąskim ekranie -->
    <div
      v-if="overlay"
      class="overlay absolute inset-0 z-3 flex items-center justify-center rounded-lg"
      :class="{ 'overlay-delayed': referenceState === 'ready' && overlay === 'loading' }"
    >
      <span
        v-if="overlay === 'loading'"
        class="spinner"
        role="status"
        aria-label="Wczytywanie danych"
      ></span>
      <span v-else class="rounded-md bg-white px-5 py-4 text-body text-muted"
        >Nie udało się wczytać danych. Odśwież stronę.</span
      >
    </div>
  </div>

  <div class="flex flex-wrap gap-5 text-sm text-muted">
    <span class="flex items-center gap-2"
      ><span class="size-3.5 rounded-xs bg-peach"></span>Do 1 h</span
    >
    <span class="flex items-center gap-2"
      ><span class="size-3.5 rounded-xs bg-beige"></span>Powyżej 1 h</span
    >
    <span class="flex items-center gap-2"
      ><span class="hatch size-3.5 rounded-xs"></span>Poza godzinami pracy</span
    >
    <span class="flex items-center gap-2"
      ><span class="size-3.5 rounded-xs bg-line"></span>Czas, który minął</span
    >
    <span class="flex items-center gap-2">Kliknij wolne pole, żeby umówić wizytę.</span>
  </div>

  <AppointmentDialog
    v-model:open="dialogOpen"
    :appointment-id="editingId"
    :preset="preset"
    @saved="onSaved"
  />
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import * as api from '@/api'
import type { Appointment, Client, Service, WorkingHours } from '@/types/domain'
import AppointmentDialog from '@/components/AppointmentDialog.vue'
import {
  DAY_SHORT,
  addDays,
  formatRange,
  formatLongDate,
  formatShortDay,
  formatSpan,
  formatTime,
  minutesOfDay,
  minutesToTime,
  sameDay,
  startOfDay,
  startOfWeek,
  timeToMinutes,
  toDateKey,
  weekday,
} from '@/utils/dates'
import { clientNameById, serviceNameById } from '@/utils/names'

const HOUR_PX = 56
const toast = useToast()

// „teraz” odświeżane co minutę: przesuwa wyszarzenie przeszłości i linię bieżącej godziny
const now = ref(new Date())
const timer = setInterval(() => (now.value = new Date()), 60_000)
onUnmounted(() => clearInterval(timer))

const view = ref<'week' | 'day'>(window.innerWidth < 900 ? 'day' : 'week')
const cursor = ref(startOfDay(new Date()))
const showCancelled = ref(false)

const hours = ref<WorkingHours[]>([])
const services = ref<Service[]>([])
const clients = ref<Client[]>([])
const appointments = ref<Appointment[]>([])

// Osobno godziny/usługi/klienci (raz) i wizyty (przy każdej zmianie zakresu dni).
// Dopóki czegoś brakuje, kalendarz jest przyciemniony, a nie „zamknięty” albo pusty.
type LoadState = 'loading' | 'ready' | 'failed'
const referenceState = ref<LoadState>('loading')
const appointmentsState = ref<LoadState>('loading')
const overlay = computed(() => {
  const states = [referenceState.value, appointmentsState.value]
  if (states.includes('failed')) return 'failed'
  return states.includes('loading') ? 'loading' : null
})

const days = computed(() => {
  if (view.value === 'day') return [cursor.value]
  const monday = startOfWeek(cursor.value)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
})

const rangeLabel = computed(() =>
  view.value === 'day'
    ? formatLongDate(cursor.value)
    : formatRange(days.value[0]!, days.value[days.value.length - 1]!),
)

// Zakres godzin siatki: od najwcześniejszego otwarcia do najpóźniejszego zamknięcia.
// Rozszerzamy go o widoczne wizyty, żeby wizyta, która po zmianie godzin pracy wypadła
// poza nie, nadal była widoczna (i dało się ją przenieść lub anulować).
const visibleAppointments = computed(() =>
  appointments.value.filter((a) => showCancelled.value || a.status === 'booked'),
)
const gridStart = computed(() => {
  const opens = hours.value.filter((h) => h.opensAt).map((h) => timeToMinutes(h.opensAt!))
  const starts = visibleAppointments.value.map((a) => minutesOfDay(new Date(a.startAt)))
  const earliest = Math.min(opens.length ? Math.min(...opens) : 9 * 60, ...starts)
  return Math.floor(earliest / 60) * 60
})
const gridEnd = computed(() => {
  const closes = hours.value.filter((h) => h.closesAt).map((h) => timeToMinutes(h.closesAt!))
  const ends = visibleAppointments.value.map((a) => {
    const end = new Date(a.endAt)
    // wizyta kończąca się o północy kończy się na końcu siatki, a nie o 0:00
    return sameDay(end, new Date(a.startAt)) ? minutesOfDay(end) : 24 * 60
  })
  const latest = Math.max(closes.length ? Math.max(...closes) : 18 * 60, ...ends)
  return Math.min(24 * 60, Math.ceil(latest / 60) * 60)
})
const hourLabels = computed(() => {
  const out: string[] = []
  for (let m = gridStart.value; m < gridEnd.value; m += 60)
    out.push(minutesToTime(m).replace(/^0/, ''))
  return out
})
const gridHeight = computed(() => ((gridEnd.value - gridStart.value) / 60) * HOUR_PX)
const px = (minutes: number) => (minutes / 60) * HOUR_PX

/** Do której minuty (od północy) dany dzień jest już przeszłością. */
function pastUntil(day: Date): number {
  const today = startOfDay(now.value)
  if (day < today) return gridEnd.value
  if (day > today) return gridStart.value
  return Math.min(gridEnd.value, Math.max(gridStart.value, minutesOfDay(now.value)))
}

function notBookable(reason: 'past' | 'closed') {
  toast.add({
    title: reason === 'past' ? 'Ten termin już minął' : 'Poza godzinami pracy gabinetu',
    description: 'Wizytę można umówić tylko na przyszły termin w godzinach pracy.',
    color: 'neutral',
  })
}

function hoursFor(day: Date) {
  const wh = hours.value.find((h) => h.weekday === weekday(day))
  if (!wh?.opensAt || !wh.closesAt) return null
  return { open: timeToMinutes(wh.opensAt), close: timeToMinutes(wh.closesAt) }
}

const serviceName = (id: string) => serviceNameById(services.value, id)
const clientName = (id: string) => clientNameById(clients.value, id)

/**
 * Bloki wizyt jednego dnia. Aktywne wizyty nigdy się nie nakładają (pilnuje tego baza),
 * ale anulowana może leżeć w tym samym czasie co nowa. Takie grupy dzielimy na kolumny
 * („tory”), aktywna wizyta zawsze po lewej.
 */
function eventsFor(day: Date) {
  const list = visibleAppointments.value
    .filter((a) => sameDay(new Date(a.startAt), day))
    .sort(
      (x, y) =>
        x.startAt.localeCompare(y.startAt) ||
        Number(x.status === 'cancelled') - Number(y.status === 'cancelled'),
    )

  const lane: number[] = []
  const laneCount: number[] = []
  let group: number[] = []
  let groupEnd = ''
  let laneEnds: string[] = []
  const closeGroup = () => {
    const n = laneEnds.length
    for (const i of group) laneCount[i] = n
    group = []
    laneEnds = []
  }
  list.forEach((a, i) => {
    if (group.length && a.startAt >= groupEnd) closeGroup()
    let l = laneEnds.findIndex((end) => end <= a.startAt)
    if (l === -1) l = laneEnds.length
    laneEnds[l] = a.endAt
    lane[i] = l
    group.push(i)
    if (a.endAt > groupEnd || group.length === 1) groupEnd = a.endAt
  })
  closeGroup()

  return list.map((a, i) => {
    const start = minutesOfDay(new Date(a.startAt))
    const lanes = laneCount[i]!
    return {
      a,
      top: px(start - gridStart.value),
      height: px(a.durationMinutes),
      left: `calc(${(lane[i]! / lanes) * 100}% + 4px)`,
      width: `calc(${100 / lanes}% - 8px)`,
      short: a.durationMinutes <= 60,
      past: new Date(a.endAt) <= now.value,
      label: [
        formatShortDay(a.startAt),
        formatSpan(a.startAt, a.endAt),
        serviceName(a.serviceId),
        clientName(a.clientId),
        a.status === 'cancelled' ? 'anulowana' : '',
      ]
        .filter(Boolean)
        .join(', '),
    }
  })
}

async function loadReference() {
  try {
    ;[hours.value, services.value, clients.value] = await Promise.all([
      api.listWorkingHours(),
      api.listServices(),
      api.listClients(),
    ])
    referenceState.value = 'ready'
  } catch (e) {
    referenceState.value = 'failed'
    throw e // toast pokazuje App.vue
  }
}

let appointmentsRequest = 0
async function loadAppointments() {
  const request = ++appointmentsRequest
  const from = days.value[0]!
  const to = addDays(days.value[days.value.length - 1]!, 1)
  // przy szybkim przełączaniu tygodni starsza odpowiedź może przyjść później: pomijamy ją
  try {
    const list = await api.listAppointments(from, to)
    if (request !== appointmentsRequest) return
    appointments.value = list
    appointmentsState.value = 'ready'
  } catch (e) {
    if (request === appointmentsRequest) appointmentsState.value = 'failed'
    throw e // toast pokazuje App.vue
  }
}

onMounted(() => Promise.all([loadReference(), loadAppointments()]))
watch([cursor, view], () => {
  appointmentsState.value = 'loading'
  return loadAppointments()
})

function move(dir: -1 | 1) {
  cursor.value = addDays(cursor.value, (view.value === 'week' ? 7 : 1) * dir)
}
function today() {
  cursor.value = startOfDay(new Date())
}

// ---------- okno wizyty ----------
const dialogOpen = ref(false)
const editingId = ref<string | null>(null)
const preset = ref<{ date?: string; time?: string } | null>(null)

function openNew(date?: Date, minutes?: number) {
  editingId.value = null
  preset.value = date
    ? { date: toDateKey(date), time: minutes != null ? minutesToTime(minutes) : undefined }
    : null
  dialogOpen.value = true
}
function openEdit(a: Appointment) {
  editingId.value = a.id
  preset.value = null
  dialogOpen.value = true
}

function onColumnClick(day: Date, e: MouseEvent) {
  const wh = hoursFor(day)
  if (!wh) return
  const y = e.offsetY
  let minutes = gridStart.value + Math.floor(((y / HOUR_PX) * 60) / 15) * 15
  if (minutes < wh.open || minutes >= wh.close) return notBookable('closed')
  // kliknięcie w bieżący kwadrans: pierwszy pełny kwadrans od teraz
  const past = pastUntil(day)
  if (minutes < past) minutes = Math.ceil(past / 15) * 15
  if (minutes >= wh.close) return notBookable('past')
  openNew(day, minutes)
}

async function onSaved() {
  clients.value = await api.listClients()
  await loadAppointments()
}

// liczone od zegara odświeżanego co minutę, więc po północy podświetlenie przechodzi na nowy dzień
const isToday = (d: Date) => sameDay(d, now.value)
</script>

<style scoped>
.overlay {
  background: color-mix(in srgb, var(--color-ink) 10%, transparent);
  cursor: progress;
}
/* na przyciemnionym tle domyślne kolory kółka są za jasne */
.overlay .spinner {
  border-color: white;
  border-top-color: var(--color-gold-700);
}
/* zmiana tygodnia trwa zwykle ułamek sekundy: bez opóźnienia kalendarz by migał */
.overlay-delayed {
  animation: overlay-in 0.15s 0.2s backwards;
}
@keyframes overlay-in {
  from {
    opacity: 0;
  }
}
/* przeszłość: półprzezroczysta szarość, wizyty pod spodem dalej widać */
.past {
  background: color-mix(in srgb, var(--color-line) 55%, transparent);
}
.ev:hover {
  outline: 2px solid var(--color-ink);
}
.ev:focus-visible {
  outline: 2px solid var(--color-gold-500);
}
</style>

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

// zakres godzin siatki: od najwcześniejszego otwarcia do najpóźniejszego zamknięcia
const gridStart = computed(() => {
  const opens = hours.value.filter((h) => h.opensAt).map((h) => timeToMinutes(h.opensAt!))
  return Math.floor((opens.length ? Math.min(...opens) : 9 * 60) / 60) * 60
})
const gridEnd = computed(() => {
  const closes = hours.value.filter((h) => h.closesAt).map((h) => timeToMinutes(h.closesAt!))
  return Math.ceil((closes.length ? Math.max(...closes) : 18 * 60) / 60) * 60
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

const serviceName = (id: string) => services.value.find((s) => s.id === id)?.name ?? '—'
const clientName = (id: string) => {
  const c = clients.value.find((x) => x.id === id)
  return c ? `${c.firstName} ${c.lastName}` : ''
}

function eventsFor(day: Date) {
  return appointments.value
    .filter((a) => sameDay(new Date(a.startAt), day))
    .filter((a) => showCancelled.value || a.status === 'booked')
    .map((a) => {
      const start = minutesOfDay(new Date(a.startAt))
      return {
        a,
        top: px(start - gridStart.value),
        height: px(a.durationMinutes),
        short: a.durationMinutes <= 60,
        past: new Date(a.endAt) <= now.value,
      }
    })
}

async function loadReference() {
  ;[hours.value, services.value] = await Promise.all([api.listWorkingHours(), api.listServices()])
  clients.value = await api.listClients()
}

async function loadAppointments() {
  const from = days.value[0]!
  const to = addDays(days.value[days.value.length - 1]!, 1)
  appointments.value = await api.listAppointments(from, to)
}

onMounted(async () => {
  await loadReference()
  await loadAppointments()
})
watch([cursor, view], loadAppointments)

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

const isToday = (d: Date) => sameDay(d, new Date())
</script>

<template>
  <header class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1.5">
      <h1 class="page-title">Kalendarz</h1>
      <div class="text-base text-[#6B6C70]">{{ rangeLabel }}</div>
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
      <label class="flex min-h-11 items-center gap-2 text-[15px]">
        <input v-model="showCancelled" type="checkbox" class="size-[18px] accent-[#222325]" />
        Pokaż anulowane
      </label>
      <div class="flex" role="group" aria-label="Widok">
        <button
          type="button"
          class="btn btn-sm"
          :class="view === 'day' ? 'btn-primary' : 'btn-outline !border-[#D6D1CA]'"
          :aria-pressed="view === 'day'"
          @click="view = 'day'"
        >
          Dzień
        </button>
        <button
          type="button"
          class="btn btn-sm"
          :class="view === 'week' ? 'btn-primary' : 'btn-outline !border-[#D6D1CA]'"
          :aria-pressed="view === 'week'"
          @click="view = 'week'"
        >
          Tydzień
        </button>
      </div>
    </div>
  </div>

  <div class="overflow-x-auto border border-[#E8E4E0] bg-white">
    <div
      class="grid"
      :style="{
        gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))`,
        minWidth: view === 'week' ? '860px' : '0',
      }"
    >
      <!-- nagłówki dni -->
      <div class="h-14 border-b border-[#E8E4E0]"></div>
      <div
        v-for="d in days"
        :key="'h' + toDateKey(d)"
        class="flex h-14 flex-col items-center justify-center border-l border-[#E8E4E0]"
        :class="isToday(d) ? 'border-b-2 !border-b-[#C59356] bg-[#FBF6F0]' : 'border-b'"
      >
        <span
          class="font-display text-[10px] font-semibold tracking-[2px]"
          :class="isToday(d) ? 'text-[#8A6232]' : 'text-[#6B6C70]'"
          >{{ DAY_SHORT[weekday(d) - 1] }}</span
        >
        <span class="text-lg text-[#222325]" :class="{ 'font-semibold': isToday(d) }">{{
          d.getDate()
        }}</span>
      </div>

      <!-- oś godzin -->
      <div class="flex flex-col text-xs text-[#6B6C70]">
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
        class="relative cursor-pointer border-l border-[#E8E4E0]"
        :style="{
          height: gridHeight + 'px',
          background: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR_PX - 1}px, #EFEBE6 ${HOUR_PX - 1}px ${HOUR_PX}px)`,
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
          v-else
          class="hatch absolute inset-0 flex cursor-not-allowed items-center justify-center"
          title="Gabinet zamknięty"
          @click="notBookable('closed')"
        >
          <span
            class="bg-white px-2.5 py-1.5 font-display text-[10px] font-semibold tracking-[2px] text-[#6B6C70] uppercase"
            >Zamknięte</span
          >
        </div>

        <div
          v-if="pastUntil(d) > gridStart"
          class="past absolute inset-x-0 top-0 z-[1] cursor-not-allowed"
          title="Ten termin już minął"
          :style="{ height: px(pastUntil(d) - gridStart) + 'px' }"
          @click="notBookable('past')"
        ></div>
        <div
          v-if="isToday(d) && pastUntil(d) > gridStart && pastUntil(d) < gridEnd"
          class="pointer-events-none absolute inset-x-0 z-[3] h-0.5 bg-[#C59356]"
          :style="{ top: px(pastUntil(d) - gridStart) - 1 + 'px' }"
          aria-hidden="true"
        ></div>

        <button
          v-for="ev in eventsFor(d)"
          :key="ev.a.id"
          type="button"
          class="ev absolute right-1 left-1 z-[2] box-border cursor-pointer overflow-hidden px-2 py-1 text-left text-[#222325]"
          :class="[
            ev.a.status === 'cancelled'
              ? 'bg-[#EFEBE6] text-[#8B8C90] line-through'
              : ev.short
                ? 'bg-[#F9D5C6]'
                : 'bg-[#EAD9C5]',
            { 'opacity-55': ev.past },
          ]"
          :style="{ top: ev.top + 2 + 'px', height: ev.height - 4 + 'px' }"
          @click="openEdit(ev.a)"
        >
          <div v-if="ev.height >= 48" class="text-xs text-[#5A4A44]">
            {{ formatSpan(ev.a.startAt, ev.a.endAt) }}
          </div>
          <div class="text-sm leading-tight font-semibold">
            {{ ev.height < 48 ? `${formatTime(ev.a.startAt)} ` : ''
            }}{{ serviceName(ev.a.serviceId) }}
          </div>
          <div v-if="ev.height >= 72" class="text-[13px]">{{ clientName(ev.a.clientId) }}</div>
        </button>
      </div>
    </div>
  </div>

  <div class="flex flex-wrap gap-5 text-sm text-[#6B6C70]">
    <span class="flex items-center gap-2"><span class="size-3.5 bg-[#F9D5C6]"></span>Do 1 h</span>
    <span class="flex items-center gap-2"
      ><span class="size-3.5 bg-[#EAD9C5]"></span>Powyżej 1 h</span
    >
    <span class="flex items-center gap-2"
      ><span class="hatch size-3.5"></span>Poza godzinami pracy</span
    >
    <span class="flex items-center gap-2"
      ><span class="size-3.5 bg-[#E8E4E0]"></span>Czas, który minął</span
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

<style scoped>
.hatch {
  background: repeating-linear-gradient(135deg, #f1eeea 0 8px, #e8e4e0 8px 16px);
}
/* przeszłość: półprzezroczysta szarość, wizyty pod spodem dalej widać */
.past {
  background: rgb(232 228 224 / 0.55);
}
.ev:hover {
  outline: 2px solid #222325;
}
.ev:focus-visible {
  outline: 2px solid #c59356;
}
</style>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import * as api from '@/api'
import type { Appointment, Client, Service, WorkingHours } from '@/types/domain'
import {
  DAY_NAMES,
  addDays,
  formatShortDay,
  formatSpan,
  minutesOfDay,
  timeToMinutes,
  weekday,
} from '@/utils/dates'
import { errorMessage } from '@/utils/errors'

interface Row {
  weekday: number
  open: boolean
  from: string
  to: string
}

const toast = useToast()
const rows = ref<Row[]>([])
const saving = ref(false)
const outside = ref<Appointment[]>([])
const services = ref<Service[]>([])
const clients = ref<Client[]>([])

onMounted(async () => {
  const hours = await api.listWorkingHours()
  rows.value = hours.map((h) => ({
    weekday: h.weekday,
    open: !!h.opensAt,
    from: h.opensAt ?? '09:00',
    to: h.closesAt ?? '17:00',
  }))
  ;[services.value, clients.value] = await Promise.all([api.listServices(), api.listClients()])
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
    toast.add({ title: 'Zapisano godziny pracy', color: 'success' })
    await checkOutside(hours)
  } catch (e) {
    toast.add({ title: errorMessage(e), color: 'error' })
  } finally {
    saving.value = false
  }
}

/** Zaplanowane wizyty, które po zmianie wypadają poza godzinami (nie są usuwane). */
async function checkOutside(hours: WorkingHours[]) {
  const now = new Date()
  const upcoming = await api.listAppointments(now, addDays(now, 365))
  outside.value = upcoming.filter((a) => {
    if (a.status !== 'booked') return false
    const s = new Date(a.startAt)
    const wh = hours.find((h) => h.weekday === weekday(s))
    if (!wh?.opensAt || !wh.closesAt) return true
    return (
      minutesOfDay(s) < timeToMinutes(wh.opensAt) ||
      minutesOfDay(new Date(a.endAt)) > timeToMinutes(wh.closesAt)
    )
  })
}

const describe = (a: Appointment) => {
  const svc = services.value.find((s) => s.id === a.serviceId)?.name ?? ''
  const c = clients.value.find((x) => x.id === a.clientId)
  return `${formatShortDay(a.startAt)}, ${formatSpan(a.startAt, a.endAt)}, ${svc}${c ? ` (${c.firstName} ${c.lastName})` : ''}`
}
</script>

<template>
  <header class="flex flex-col gap-1.5">
    <h1 class="page-title">Godziny pracy</h1>
    <div class="text-base text-[#6B6C70]">
      Jeden przedział na dzień. Wizyty można umawiać tylko w tych godzinach.
    </div>
  </header>

  <form class="panel flex max-w-[760px] flex-col" novalidate @submit.prevent="save">
    <div
      class="hidden grid-cols-[1.4fr_1fr_1fr_1fr] gap-4 border-b border-[#E8E4E0] bg-[#FBF9F7] px-6 py-3.5 sm:grid"
    >
      <span class="lbl !text-[10px] !text-[#6B6C70]">Dzień</span>
      <span class="lbl !text-[10px] !text-[#6B6C70]">Otwarte</span>
      <span class="lbl !text-[10px] !text-[#6B6C70]">Od</span>
      <span class="lbl !text-[10px] !text-[#6B6C70]">Do</span>
    </div>
    <div
      v-for="r in rows"
      :key="r.weekday"
      class="grid grid-cols-2 items-center gap-3 border-b border-[#EFEBE6] px-6 py-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr] sm:gap-4"
    >
      <span class="text-base font-medium text-[#222325]">{{ DAY_NAMES[r.weekday - 1] }}</span>
      <label class="flex min-h-11 items-center gap-2 text-[15px]">
        <input v-model="r.open" type="checkbox" class="size-[18px] accent-[#222325]" />
        {{ r.open ? 'Tak' : 'Nie' }}
      </label>
      <input
        v-model="r.from"
        class="fld"
        type="time"
        step="900"
        :disabled="!r.open"
        :aria-label="DAY_NAMES[r.weekday - 1] + ', od'"
        :aria-invalid="invalid.includes(r)"
      />
      <input
        v-model="r.to"
        class="fld"
        type="time"
        step="900"
        :disabled="!r.open"
        :aria-label="DAY_NAMES[r.weekday - 1] + ', do'"
        :aria-invalid="invalid.includes(r)"
      />
    </div>
    <div class="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
      <span class="text-sm" :class="invalid.length ? 'text-[#A3401F]' : 'text-[#6B6C70]'">
        Godzina zamknięcia musi być późniejsza niż otwarcia.
      </span>
      <button type="submit" class="btn btn-primary" :disabled="saving || !!invalid.length">
        Zapisz godziny
      </button>
    </div>
  </form>

  <div v-if="outside.length" role="status" class="alert-warn flex max-w-[760px] flex-col gap-2">
    <strong class="font-display text-xs tracking-[2px] uppercase">
      {{ outside.length }}
      {{ outside.length === 1 ? 'zaplanowana wizyta wypada' : 'zaplanowane wizyty wypadają' }} poza
      nowymi godzinami
    </strong>
    <ul class="m-0 flex list-none flex-col gap-1 p-0">
      <li v-for="a in outside" :key="a.id">{{ describe(a) }}</li>
    </ul>
    <span>
      Zmiana godzin ich nie usuwa.
      <RouterLink :to="{ name: 'calendar' }" class="text-[#8A6232]"
        >Przenieś lub anuluj je w kalendarzu</RouterLink
      >.
    </span>
  </div>
</template>

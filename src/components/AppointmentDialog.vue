<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import * as api from '@/api'
import type { Appointment, Client, Profile, Service, WorkingHours } from '@/types/domain'
import ClientFormDialog from '@/components/ClientFormDialog.vue'
import { computeFreeSlots } from '@/utils/slots'
import {
  addDays,
  addMinutes,
  atTime,
  formatDateTime,
  formatShortDay,
  formatSpan,
  fromDateKey,
  minutesOfDay,
  minutesToTime,
  toDateKey,
} from '@/utils/dates'
import { formatPrice } from '@/utils/money'
import { ApiError, errorMessage } from '@/utils/errors'

const props = defineProps<{
  appointmentId: string | null
  preset?: { date?: string; time?: string; clientId?: string } | null
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()

const toast = useToast()

const services = ref<Service[]>([])
const hours = ref<WorkingHours[]>([])
const clients = ref<Client[]>([])
const profiles = ref<Profile[]>([])
const dayAppointments = ref<Appointment[]>([])
const original = ref<Appointment | null>(null)

const clientId = ref<string | undefined>()
const serviceId = ref('')
const date = ref(toDateKey(new Date()))
const time = ref('')
const notes = ref('')
const cancelReason = ref('')

const error = ref('')
const saving = ref(false)
const clientDialog = ref(false)

const isEdit = computed(() => !!props.appointmentId)
const isCancelled = computed(() => original.value?.status === 'cancelled')
const isPast = computed(() => !!original.value && new Date(original.value.endAt) < new Date())
// wizyty anulowane i te, które już się odbyły, są tylko do podglądu (edycja zmieniałaby historię)
const readOnly = computed(() => isCancelled.value || isPast.value)
const todayKey = computed(() => toDateKey(new Date()))
const dialogTitle = computed(() =>
  readOnly.value ? 'Szczegóły wizyty' : isEdit.value ? 'Edycja wizyty' : 'Nowa wizyta',
)

const service = computed(() => services.value.find((s) => s.id === serviceId.value))
// przy edycji bez zmiany usługi obowiązuje czas zapisany w wizycie (kopia z chwili rezerwacji)
const duration = computed(() =>
  original.value && original.value.serviceId === serviceId.value
    ? original.value.durationMinutes
    : (service.value?.durationMinutes ?? 0),
)
const price = computed(() =>
  original.value && original.value.serviceId === serviceId.value
    ? original.value.price
    : (service.value?.price ?? 0),
)
const serviceOptions = computed(() =>
  services.value.filter((s) => s.isActive || s.id === original.value?.serviceId),
)
const clientItems = computed(() =>
  clients.value.map((c) => ({
    label: [`${c.firstName} ${c.lastName}`, c.phone || c.email].filter(Boolean).join(' · '),
    value: c.id,
  })),
)

const slots = computed(() => {
  const day = fromDateKey(date.value)
  const others = dayAppointments.value.filter((a) => a.id !== props.appointmentId)
  const free = computeFreeSlots(day, hours.value, others, duration.value, new Date())
  // bieżący termin edytowanej wizyty zostaje na liście, nawet jeśli już minął
  const o = original.value
  if (o && toDateKey(new Date(o.startAt)) === date.value) {
    const t = minutesToTime(minutesOfDay(new Date(o.startAt)))
    if (!free.includes(t)) free.push(t)
    free.sort()
  }
  return free
})

const startAt = computed(() => (time.value ? atTime(fromDateKey(date.value), time.value) : null))
const summary = computed(() => {
  if (!startAt.value || !duration.value) return '—'
  const end = addMinutes(startAt.value, duration.value)
  return `${formatShortDay(startAt.value)}, ${formatSpan(startAt.value.toISOString(), end.toISOString())}`
})
const nameOf = (id: string | null) => profiles.value.find((p) => p.id === id)?.fullName ?? '—'

async function loadDay() {
  const day = fromDateKey(date.value)
  dayAppointments.value = await api.listAppointments(day, addDays(day, 1))
}

watch(open, async (isOpen) => {
  if (!isOpen) return
  error.value = ''
  cancelReason.value = ''
  ;[services.value, hours.value, clients.value, profiles.value] = await Promise.all([
    api.listServices(),
    api.listWorkingHours(),
    api.listClients(),
    api.listProfiles(),
  ])
  original.value = props.appointmentId ? await api.getAppointment(props.appointmentId) : null
  const o = original.value
  if (o) {
    clientId.value = o.clientId
    serviceId.value = o.serviceId
    date.value = toDateKey(new Date(o.startAt))
    time.value = minutesToTime(minutesOfDay(new Date(o.startAt)))
    notes.value = o.notes
  } else {
    clientId.value = props.preset?.clientId
    serviceId.value = serviceOptions.value[0]?.id ?? ''
    const presetDate = props.preset?.date
    date.value = presetDate && presetDate >= todayKey.value ? presetDate : todayKey.value
    time.value = props.preset?.time ?? ''
    notes.value = ''
  }
  await loadDay()
})

watch(date, loadDay)
// po zmianie daty lub usługi wybrana godzina może przestać być wolna
watch(slots, (list) => {
  if (time.value && !list.includes(time.value)) time.value = ''
})

async function save() {
  error.value = ''
  if (!clientId.value) return (error.value = 'Wybierz klienta.')
  if (!serviceId.value) return (error.value = 'Wybierz usługę.')
  if (date.value < todayKey.value) return (error.value = 'Nie można umówić wizyty w przeszłości.')
  if (!startAt.value) return (error.value = 'Wybierz godzinę rozpoczęcia.')
  saving.value = true
  try {
    const input = {
      clientId: clientId.value,
      serviceId: serviceId.value,
      startAt: startAt.value.toISOString(),
      notes: notes.value.trim(),
    }
    if (props.appointmentId) await api.updateAppointment(props.appointmentId, input)
    else await api.createAppointment(input)
    toast.add({
      title: isEdit.value ? 'Zapisano zmiany wizyty' : 'Wizyta umówiona',
      color: 'success',
    })
    emit('saved')
    open.value = false
  } catch (e) {
    error.value = errorMessage(e)
    if (e instanceof ApiError && e.code === 'slot_taken') {
      await loadDay()
      emit('saved') // odśwież kalendarz w tle
    }
  } finally {
    saving.value = false
  }
}

async function cancelVisit() {
  if (!props.appointmentId) return
  saving.value = true
  try {
    await api.cancelAppointment(props.appointmentId, cancelReason.value.trim())
    toast.add({ title: 'Wizyta anulowana, termin jest wolny', color: 'success' })
    emit('saved')
    open.value = false
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    saving.value = false
  }
}

function onClientCreated(c: Client) {
  clients.value = [...clients.value, c]
  clientId.value = c.id
}

const statusLabel = computed(() => {
  if (!original.value) return 'Rezerwacja'
  if (isCancelled.value) return 'Wizyta · anulowana'
  return isPast.value ? 'Wizyta · odbyta' : 'Wizyta · zarezerwowana'
})
</script>

<template>
  <UModal
    v-model:open="open"
    :title="dialogTitle"
    :description="statusLabel"
    :close="{ color: 'neutral', variant: 'ghost' }"
    :ui="{
      content: 'max-w-[960px] rounded-none bg-[#F9F8F7]',
      header: 'relative px-8 py-6 border-b border-[#E8E4E0]',
      wrapper: 'flex flex-col-reverse gap-1',
      title: 'm-0 text-[22px] font-medium tracking-[3px] text-[#222325]',
      description:
        'm-0 font-display text-[10px] font-semibold tracking-[2px] uppercase text-[#8A6232]',
      close:
        'top-1/2 -translate-y-1/2 end-8 size-11 justify-center rounded-none ring-1 ring-[#D6D1CA]',
      body: 'p-0 sm:p-0',
    }"
  >
    <template #body>
      <div class="flex flex-wrap">
        <form
          class="box-border flex min-w-0 flex-[999_1_480px] flex-col gap-5 px-8 py-7"
          novalidate
          @submit.prevent="save"
        >
          <div v-if="error" role="alert" class="alert-error">{{ error }}</div>
          <div v-if="isCancelled" class="alert-warn">
            Anulowanej wizyty nie można edytować.
            <span v-if="original?.cancelReason">Powód: {{ original.cancelReason }}.</span>
          </div>
          <div v-else-if="isPast" class="alert-warn">
            Ta wizyta już się odbyła, dlatego jest tylko do podglądu.
          </div>

          <fieldset :disabled="readOnly" class="m-0 flex flex-col gap-5 border-0 p-0">
            <div class="flex flex-col gap-2">
              <label class="lbl" for="ap-client">Klient</label>
              <div class="flex gap-2">
                <USelectMenu
                  id="ap-client"
                  v-model="clientId"
                  :items="clientItems"
                  value-key="value"
                  placeholder="Wyszukaj klienta…"
                  :search-input="{ placeholder: 'Imię, nazwisko, telefon…' }"
                  class="min-w-0 flex-1"
                  :ui="{ base: 'min-h-12 rounded-none text-base' }"
                />
                <button
                  v-if="!readOnly"
                  type="button"
                  class="btn btn-outline !min-h-12 flex-none"
                  @click="clientDialog = true"
                >
                  + Nowy
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="flex flex-col gap-2">
                <label class="lbl" for="ap-service">Usługa</label>
                <select id="ap-service" v-model="serviceId" class="fld">
                  <option v-for="s in serviceOptions" :key="s.id" :value="s.id">
                    {{ s.name }} ({{ s.durationMinutes }} min)
                  </option>
                </select>
              </div>
              <div class="flex flex-col gap-2">
                <label class="lbl" for="ap-date">Data</label>
                <input
                  id="ap-date"
                  v-model="date"
                  class="fld"
                  type="date"
                  :min="readOnly ? undefined : todayKey"
                  required
                />
              </div>
            </div>

            <fieldset class="m-0 flex flex-col gap-2.5 border-0 p-0">
              <legend class="lbl pb-2.5">
                {{ readOnly ? 'Godzina rozpoczęcia' : 'Godzina rozpoczęcia · wolne terminy' }}
              </legend>
              <div v-if="readOnly" class="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <span class="slot slot-static" aria-pressed="true">{{
                  time.replace(/^0/, '')
                }}</span>
              </div>
              <div v-else-if="slots.length" class="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <button
                  v-for="s in slots"
                  :key="s"
                  type="button"
                  class="slot"
                  :aria-pressed="time === s"
                  @click="time = s"
                >
                  {{ s.replace(/^0/, '') }}
                </button>
              </div>
              <div v-else class="text-[15px] text-[#6B6C70]">
                Brak wolnych terminów tego dnia. Wybierz inną datę.
              </div>
              <div v-if="!readOnly" class="text-sm leading-normal text-[#6B6C70]">
                Pokazujemy tylko godziny, w których cała usługa ({{ duration }} min) mieści się w
                godzinach pracy i nie koliduje z inną wizytą.
              </div>
            </fieldset>

            <div class="flex flex-col gap-2">
              <label class="lbl" for="ap-notes">Notatka</label>
              <textarea id="ap-notes" v-model="notes" class="fld" rows="3"></textarea>
            </div>
          </fieldset>

          <div class="flex flex-wrap justify-end gap-3 pt-2">
            <button type="button" class="btn btn-outline" @click="open = false">
              {{ readOnly ? 'Zamknij' : 'Anuluj zmiany' }}
            </button>
            <button v-if="!readOnly" type="submit" class="btn btn-primary" :disabled="saving">
              Zapisz wizytę
            </button>
          </div>
        </form>

        <aside
          class="box-border flex flex-[1_1_280px] flex-col gap-6 border-l border-[#E8E4E0] bg-white px-7 py-7"
        >
          <div class="flex flex-col gap-3">
            <div class="section-title">Podsumowanie</div>
            <div class="flex justify-between gap-3 text-[15px]">
              <span class="text-[#6B6C70]">Termin</span
              ><span class="text-right">{{ summary }}</span>
            </div>
            <div class="flex justify-between gap-3 text-[15px]">
              <span class="text-[#6B6C70]">Czas trwania</span><span>{{ duration }} min</span>
            </div>
            <div class="flex justify-between gap-3 text-[15px]">
              <span class="text-[#6B6C70]">Cena</span><span>{{ formatPrice(price) }}</span>
            </div>
            <RouterLink
              v-if="clientId"
              :to="{ name: 'client', params: { id: clientId } }"
              class="text-[15px] text-[#8A6232] hover:text-[#222325]"
              @click="open = false"
            >
              Otwórz kartę klienta →
            </RouterLink>
          </div>

          <div
            v-if="original"
            class="flex flex-col gap-1 border-t border-[#E8E4E0] pt-4 text-[13px] text-[#6B6C70]"
          >
            <span
              >Utworzona: {{ nameOf(original.createdBy) }},
              {{ formatDateTime(original.createdAt) }}</span
            >
            <span
              >Zmieniona: {{ nameOf(original.updatedBy) }},
              {{ formatDateTime(original.updatedAt) }}</span
            >
          </div>

          <div
            v-if="original && !isCancelled && !isPast"
            class="flex flex-col gap-3 border-t border-[#E8E4E0] pt-5"
          >
            <div class="section-title !text-[#A3401F]">Anulowanie wizyty</div>
            <label for="ap-reason" class="text-sm">Powód (opcjonalnie)</label>
            <input
              id="ap-reason"
              v-model="cancelReason"
              class="fld"
              placeholder="np. klientka zachorowała"
            />
            <button type="button" class="btn btn-danger" :disabled="saving" @click="cancelVisit">
              Anuluj wizytę
            </button>
            <span class="text-[13px] leading-normal text-[#6B6C70]">
              Termin zwolni się od razu. Anulowanej wizyty nie można edytować.
            </span>
          </div>
        </aside>
      </div>
    </template>
  </UModal>

  <ClientFormDialog v-model:open="clientDialog" @saved="onClientCreated" />
</template>

<style scoped>
.slot {
  min-height: 44px;
  border: 1px solid #d6d1ca;
  background: #fff;
  font-size: 15px;
  color: #222325;
  cursor: pointer;
}
.slot:hover {
  border-color: #222325;
}
.slot[aria-pressed='true'] {
  background: #222325;
  border-color: #222325;
  color: #f9f8f7;
  font-weight: 600;
}
.slot-static {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: default;
}
.slot:disabled {
  background: #efebe6;
  color: #8b8c90;
  cursor: not-allowed;
}
</style>

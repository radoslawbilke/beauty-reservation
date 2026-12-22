<template>
  <UModal
    :open="open && ready"
    :title="dialogTitle"
    :description="statusLabel"
    :close="modalClose"
    :ui="modalUi('max-w-240', { body: 'p-0 sm:p-0' })"
    @update:open="(v: boolean) => !v && (open = false)"
  >
    <template #body>
      <div class="flex flex-wrap">
        <form
          class="box-border flex min-w-0 split-main flex-col gap-5 px-8 py-7"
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
                  :ui="{ base: 'min-h-12 rounded-md text-base' }"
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
                  v-picker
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
              <div
                v-else-if="loadingSlots"
                class="grid grid-cols-3 gap-2 sm:grid-cols-6"
                role="status"
                aria-label="Ładowanie wolnych terminów"
              >
                <span v-for="n in 12" :key="n" class="slot-skeleton"></span>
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
              <div v-else class="text-body text-muted">
                Brak wolnych terminów tego dnia. Wybierz inną datę.
              </div>
              <div v-if="!readOnly" class="text-sm leading-normal text-muted">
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
          class="box-border flex split-side flex-col gap-6 border-l border-line bg-white px-7 py-7"
        >
          <div class="flex flex-col gap-3">
            <div class="section-title">Podsumowanie</div>
            <div class="flex justify-between gap-3 text-body">
              <span class="text-muted">Termin</span><span class="text-right">{{ summary }}</span>
            </div>
            <div class="flex justify-between gap-3 text-body">
              <span class="text-muted">Czas trwania</span><span>{{ duration }} min</span>
            </div>
            <div class="flex justify-between gap-3 text-body">
              <span class="text-muted">Cena</span><span>{{ formatPrice(price) }}</span>
            </div>
            <RouterLink
              v-if="clientId"
              :to="{ name: 'client', params: { id: clientId } }"
              target="_blank"
              class="text-body text-gold-700 hover:text-ink"
            >
              Otwórz kartę klienta ↗<span class="sr-only"> (w nowej karcie)</span>
            </RouterLink>
          </div>

          <div
            v-if="original"
            class="flex flex-col gap-1 border-t border-line pt-4 text-note text-muted"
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
            class="flex flex-col gap-3 border-t border-line pt-5"
          >
            <div class="section-title !text-danger">Anulowanie wizyty</div>
            <label for="ap-reason" class="text-sm">Powód (opcjonalnie)</label>
            <input
              id="ap-reason"
              v-model="cancelReason"
              class="fld"
              placeholder="np. klientka zachorowała"
            />
            <button
              type="button"
              class="btn btn-danger"
              :disabled="saving"
              @click="confirmCancel = true"
            >
              Anuluj wizytę
            </button>
            <span class="text-note leading-normal text-muted">
              Termin zwolni się od razu. Anulowanej wizyty nie można edytować.
            </span>
          </div>
        </aside>
      </div>
    </template>
  </UModal>

  <ClientFormDialog v-model:open="clientDialog" @saved="onClientCreated" />
  <ConfirmDialog
    v-model:open="confirmCancel"
    title="Anulować wizytę?"
    :message="cancelMessage"
    confirm-label="Tak, anuluj wizytę"
    cancel-label="Nie, wróć"
    danger
    :busy="saving"
    @confirm="cancelVisit"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import * as api from '@/api'
import type { Appointment, Client, Profile, Service, WorkingHours } from '@/types/domain'
import ClientFormDialog from '@/components/ClientFormDialog.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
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
import { modalClose, modalUi } from '@/utils/modal'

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
// true, dopóki nie mamy godzin pracy i wizyt wybranego dnia: wtedy zamiast godzin pokazujemy szkielet
const loadingSlots = ref(true)
let dayRequest = 0
// Okno pokazujemy dopiero z kompletnymi danymi. Inaczej przez chwilę byłby widoczny stan
// poprzedniej wizyty (np. tytuł „Szczegóły wizyty” po kliknięciu „Nowa wizyta”).
const ready = ref(false)
let openRequest = 0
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
const confirmCancel = ref(false)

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
  const request = ++dayRequest
  loadingSlots.value = true
  const day = fromDateKey(date.value)
  const list = await api.listAppointments(day, addDays(day, 1))
  // przy szybkiej zmianie daty starsza odpowiedź może przyjść później, wtedy ją pomijamy
  if (request !== dayRequest) return
  dayAppointments.value = list
  loadingSlots.value = false
}

watch(open, async (isOpen) => {
  const request = ++openRequest
  if (!isOpen) {
    ready.value = false
    return
  }
  loadingSlots.value = true
  error.value = ''
  cancelReason.value = ''
  const [svc, wh, cl, pr, appt] = await Promise.all([
    api.listServices(),
    api.listWorkingHours(),
    api.listClients(),
    api.listProfiles(),
    props.appointmentId ? api.getAppointment(props.appointmentId) : null,
  ])
  if (request !== openRequest) return
  ;[services.value, hours.value, clients.value, profiles.value] = [svc, wh, cl, pr]
  original.value = appt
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
  // w trakcie wczytywania okno mogło zostać zamknięte albo otwarte dla innej wizyty
  if (request === openRequest && open.value) ready.value = true
})

// zmiana daty w otwartym oknie; ewentualne podwójne pobranie przy otwieraniu rozstrzyga dayRequest
watch(date, () => {
  if (open.value) loadDay()
})
// po zmianie daty lub usługi wybrana godzina może przestać być wolna
watch(slots, (list) => {
  if (loadingSlots.value) return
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

const cancelMessage = computed(() => {
  const who = clients.value.find((c) => c.id === clientId.value)
  const name = who ? `${who.firstName} ${who.lastName}` : 'klienta'
  return `Wizyta: ${name}, ${summary.value}. Termin od razu się zwolni, a anulowanej wizyty nie da się już edytować ani przywrócić.`
})

async function cancelVisit() {
  if (!props.appointmentId) return
  saving.value = true
  try {
    await api.cancelAppointment(props.appointmentId, cancelReason.value.trim())
    toast.add({ title: 'Wizyta anulowana, termin jest wolny', color: 'success' })
    emit('saved')
    confirmCancel.value = false
    open.value = false
  } catch (e) {
    confirmCancel.value = false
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

<style scoped>
.slot {
  border-radius: var(--radius-md);
  min-height: 44px;
  border: 1px solid var(--color-line-strong);
  background: white;
  font-size: var(--text-body);
  color: var(--color-ink);
  cursor: pointer;
}
.slot-skeleton {
  border-radius: var(--radius-md);
  min-height: 44px;
  background: var(--color-sand);
  animation: slot-pulse 1.2s ease-in-out infinite;
}
@keyframes slot-pulse {
  50% {
    opacity: 0.45;
  }
}
@media (prefers-reduced-motion: reduce) {
  .slot-skeleton {
    animation: none;
  }
}
.slot:hover {
  border-color: var(--color-ink);
}
.slot[aria-pressed='true'] {
  background: var(--color-ink);
  border-color: var(--color-ink);
  color: var(--color-cream);
  font-weight: 600;
}
.slot-static {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: default;
}
.slot:disabled {
  background: var(--color-line-soft);
  color: var(--color-faint);
  cursor: not-allowed;
}
</style>

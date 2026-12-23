<template>
  <RouterLink :to="{ name: 'clients' }" class="self-start text-body text-gold-700 hover:text-ink">
    ← Klienci
  </RouterLink>

  <div v-if="notFound" class="alert-warn">Nie znaleziono klienta. Mógł zostać usunięty.</div>

  <template v-else-if="client">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex flex-col gap-1.5">
        <div class="section-title">Karta klienta</div>
        <h1 class="page-title">{{ client.firstName }} {{ client.lastName }}</h1>
      </div>
      <div class="flex flex-wrap gap-3">
        <button type="button" class="btn btn-outline" @click="editDialog = true">Edytuj</button>
        <button type="button" class="btn btn-primary" @click="openAppointment(null)">
          + Nowa wizyta
        </button>
      </div>
    </header>

    <div class="flex flex-wrap items-start gap-6">
      <section class="panel flex split-side flex-col gap-4 p-7">
        <h2 class="section-title">Dane kontaktowe</h2>
        <div class="flex flex-col gap-1">
          <span class="lbl !text-tag !text-muted">Telefon</span>
          <span class="text-base text-ink">{{ client.phone || '—' }}</span>
        </div>
        <div class="flex flex-col gap-1">
          <span class="lbl !text-tag !text-muted">E-mail</span>
          <span class="text-base break-all text-ink">{{ client.email || '—' }}</span>
        </div>
        <div class="flex flex-col gap-1">
          <span class="lbl !text-tag !text-muted">Notatka</span>
          <span class="text-base text-ink">{{ client.notes || '—' }}</span>
        </div>
        <div class="mt-2 flex flex-col gap-2 border-t border-line pt-4">
          <button
            type="button"
            class="btn btn-danger btn-sm self-start"
            :disabled="!canDelete || deleting"
            @click="confirmDelete = true"
          >
            Usuń klienta
          </button>
          <span v-if="deleteHint" class="text-note leading-normal text-muted">{{
            deleteHint
          }}</span>
        </div>
      </section>

      <QuestionnaireSection
        :client-id="client.id"
        :questionnaire="questionnaire"
        :profiles="profiles"
        @saved="questionnaire = $event"
      />
    </div>

    <section class="flex flex-col gap-3">
      <h2 class="section-title">Historia wizyt</h2>
      <div class="overflow-x-auto">
        <table class="tbl min-w-160">
          <thead>
            <tr>
              <th scope="col">Termin</th>
              <th scope="col">Usługa</th>
              <th scope="col">Cena</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in appointments" :key="a.id">
              <td>
                <button
                  type="button"
                  class="cursor-pointer text-left text-gold-700 underline underline-offset-4 hover:text-ink"
                  @click="openAppointment(a.id)"
                >
                  {{ formatDate(a.startAt) }}, {{ formatSpan(a.startAt, a.endAt) }}
                </button>
              </td>
              <td>{{ serviceName(a.serviceId) }}</td>
              <td>{{ formatPrice(a.price) }}</td>
              <td>
                <span class="badge" :class="status(a).cls">{{ status(a).label }}</span>
              </td>
            </tr>
            <tr v-if="!appointments.length">
              <td colspan="4" class="!py-8 text-center text-muted">Brak wizyt.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <ClientFormDialog v-model:open="editDialog" :client="client" @saved="client = $event" />
    <ConfirmDialog
      v-model:open="confirmDelete"
      title="Usunąć klienta?"
      :message="`Karta klienta ${fullName(client)} i jego wywiad zdrowotny zostaną trwale usunięte.`"
      confirm-label="Tak, usuń klienta"
      danger
      :busy="deleting"
      @confirm="remove"
    />
    <AppointmentDialog
      v-model:open="apptDialog"
      :appointment-id="apptId"
      :preset="apptId ? null : { clientId: client.id }"
      @saved="load"
    />
  </template>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import * as api from '@/api'
import type { Appointment, Client, Profile, Questionnaire, Service } from '@/types/domain'
import { useAuth } from '@/composables/useAuth'
import ClientFormDialog from '@/components/ClientFormDialog.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import AppointmentDialog from '@/components/AppointmentDialog.vue'
import QuestionnaireSection from '@/components/QuestionnaireSection.vue'
import { formatDate, formatSpan } from '@/utils/dates'
import { formatPrice } from '@/utils/money'
import { fullName, serviceNameById } from '@/utils/names'
import { errorMessage } from '@/utils/errors'

const props = defineProps<{ id: string }>()
const router = useRouter()
const toast = useToast()
const { isAdmin } = useAuth()

const client = ref<Client | null>(null)
const questionnaire = ref<Questionnaire | null>(null)
const appointments = ref<Appointment[]>([])
const services = ref<Service[]>([])
const profiles = ref<Profile[]>([])
const notFound = ref(false)

const editDialog = ref(false)
const apptDialog = ref(false)
const apptId = ref<string | null>(null)
const deleting = ref(false)
const confirmDelete = ref(false)

async function load() {
  const [c, q, a, s, p] = await Promise.all([
    api.getClient(props.id),
    api.getQuestionnaire(props.id),
    api.listClientAppointments(props.id),
    api.listServices(),
    api.listProfiles(),
  ])
  notFound.value = !c
  client.value = c
  questionnaire.value = q
  appointments.value = a
  services.value = s
  profiles.value = p
}
onMounted(load)
watch(() => props.id, load)

const serviceName = (id: string) => serviceNameById(services.value, id)
const canDelete = computed(() => isAdmin.value && appointments.value.length === 0)

function status(a: Appointment) {
  if (a.status === 'cancelled')
    return {
      label: a.cancelReason ? `Anulowana · ${a.cancelReason}` : 'Anulowana',
      cls: 'badge-danger',
    }
  if (new Date(a.endAt) < new Date()) return { label: 'Zakończona', cls: 'badge-muted' }
  return { label: 'Zaplanowana', cls: 'badge-ok' }
}

function openAppointment(id: string | null) {
  apptId.value = id
  apptDialog.value = true
}

async function remove() {
  if (!client.value) return
  deleting.value = true
  try {
    await api.deleteClient(client.value.id)
    confirmDelete.value = false
    toast.add({ title: 'Klient usunięty', color: 'success' })
    router.push({ name: 'clients' })
  } catch (e) {
    confirmDelete.value = false
    toast.add({ title: errorMessage(e), color: 'error' })
  } finally {
    deleting.value = false
  }
}

const deleteHint = computed(() => {
  if (!isAdmin.value) return 'Usuwać klientów może tylko administrator.'
  const n = appointments.value.length
  return n ? `Nie można usunąć klienta z wizytami (ma ich ${n}, także anulowane się liczą).` : ''
})
</script>

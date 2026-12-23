<template>
  <header class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1.5">
      <h1 class="page-title">Usługi</h1>
      <div class="text-base text-muted">
        <template v-if="loadState === 'ready'"
          >{{ activeCount }} aktywnych z {{ services.length }}</template
        >
        <template v-else>Cennik gabinetu</template>
      </div>
    </div>
    <button type="button" class="btn btn-primary" @click="openNew">+ Nowa usługa</button>
  </header>

  <div class="overflow-x-auto">
    <table class="tbl min-w-160">
      <thead>
        <tr>
          <th scope="col">Nazwa</th>
          <th scope="col">Czas</th>
          <th scope="col">Cena</th>
          <th scope="col">Status</th>
          <th scope="col"><span class="sr-only">Akcje</span></th>
        </tr>
      </thead>
      <tbody>
        <TableLoader v-if="loadState !== 'ready'" :columns="5" :failed="loadState === 'failed'" />
        <tr v-for="s in services" :key="s.id">
          <td class="font-medium !text-ink">{{ s.name }}</td>
          <td>{{ s.durationMinutes }} min</td>
          <td>{{ formatPrice(s.price) }}</td>
          <td>
            <span class="badge" :class="s.isActive ? 'badge-ok' : 'badge-muted'">
              {{ s.isActive ? 'Aktywna' : 'Wyłączona' }}
            </span>
          </td>
          <td class="text-right">
            <div class="flex justify-end gap-2">
              <button type="button" class="btn btn-outline btn-sm" @click="openEdit(s)">
                Edytuj
              </button>
              <!-- aria-disabled zamiast disabled: przycisk dalej reaguje na najechanie i fokus, więc pokazuje powód -->
              <UTooltip
                text="Ma wizyty, można ją tylko wyłączyć."
                :disabled="!s.hasAppointments"
                :delay-duration="100"
              >
                <button
                  type="button"
                  class="btn btn-danger btn-sm"
                  :aria-disabled="s.hasAppointments"
                  :aria-label="'Usuń usługę: ' + s.name"
                  @click="askDelete(s)"
                >
                  Usuń
                </button>
              </UTooltip>
            </div>
          </td>
        </tr>
        <tr v-if="loadState === 'ready' && !services.length">
          <td colspan="5" class="!py-10 text-center text-muted">Brak usług.</td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="m-0 text-note text-muted">
    Usunąć można tylko usługę bez wizyt (anulowane też się liczą), pozostałe można wyłączyć. Zmiana
    ceny nie zmienia ceny już umówionych wizyt.
  </p>

  <ServiceFormDialog v-model:open="dialog" :service="editing" @saved="onSaved" />
  <ConfirmDialog
    v-model:open="confirmDelete"
    title="Usunąć usługę?"
    :message="`Usługa „${toDelete?.name}” zostanie trwale usunięta z cennika.`"
    confirm-label="Tak, usuń usługę"
    danger
    :busy="deleting"
    @confirm="remove"
  />
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import * as api from '@/api'
import type { Service } from '@/types/domain'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ServiceFormDialog from '@/components/ServiceFormDialog.vue'
import TableLoader from '@/components/TableLoader.vue'
import { errorMessage } from '@/utils/errors'
import { formatPrice } from '@/utils/money'

const toast = useToast()
const services = ref<api.ServiceListItem[]>([])
const loadState = ref<'loading' | 'ready' | 'failed'>('loading')
const dialog = ref(false)
const editing = ref<Service | null>(null)
const toDelete = ref<Service | null>(null)
const confirmDelete = ref(false)
const deleting = ref(false)

async function load() {
  services.value = await api.listServicesWithUsage()
}
onMounted(async () => {
  try {
    await load()
    loadState.value = 'ready'
  } catch (e) {
    loadState.value = 'failed'
    throw e // toast pokazuje App.vue
  }
})

const activeCount = computed(() => services.value.filter((s) => s.isActive).length)

function openNew() {
  editing.value = null
  dialog.value = true
}
function openEdit(s: Service) {
  editing.value = s
  dialog.value = true
}
async function onSaved() {
  toast.add({ title: editing.value ? 'Zapisano usługę' : 'Dodano usługę', color: 'success' })
  await load()
}

function askDelete(item: api.ServiceListItem) {
  if (item.hasAppointments) return
  toDelete.value = item
  confirmDelete.value = true
}
async function remove() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await api.deleteService(toDelete.value.id)
    toast.add({ title: 'Usunięto usługę', color: 'success' })
  } catch (e) {
    toast.add({ title: errorMessage(e), color: 'error' })
  } finally {
    deleting.value = false
    confirmDelete.value = false
    await load()
  }
}
</script>

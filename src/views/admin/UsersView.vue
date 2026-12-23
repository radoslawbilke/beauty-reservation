<template>
  <header class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1.5">
      <h1 class="page-title">Konta</h1>
      <div class="text-base text-muted">Konta pracowników i administratorów.</div>
    </div>
    <button type="button" class="btn btn-primary" @click="dialog = true">+ Nowe konto</button>
  </header>

  <div class="overflow-x-auto">
    <table class="tbl min-w-180">
      <thead>
        <tr>
          <th scope="col">Osoba</th>
          <th scope="col">E-mail</th>
          <th scope="col">Rola</th>
          <th scope="col">Status</th>
          <th scope="col">Ostatnie logowanie</th>
          <th scope="col"><span class="sr-only">Akcje</span></th>
        </tr>
      </thead>
      <tbody>
        <TableLoader v-if="loadState !== 'ready'" :columns="6" :failed="loadState === 'failed'" />
        <tr v-for="u in users" :key="u.id">
          <td class="font-medium !text-ink">
            {{ u.fullName }}
            <span v-if="u.id === me?.id" class="text-note font-normal text-muted">(Ty)</span>
          </td>
          <td>{{ u.email }}</td>
          <td>
            <select
              class="fld !min-h-11 !w-auto"
              :value="u.role"
              :disabled="u.id === me?.id || busyId === u.id"
              :aria-label="'Rola: ' + u.fullName"
              @change="patch(u, { role: ($event.target as HTMLSelectElement).value as Role })"
            >
              <option value="employee">Pracownik</option>
              <option value="admin">Administrator</option>
            </select>
          </td>
          <td>
            <span class="badge" :class="u.isActive ? 'badge-ok' : 'badge-muted'">
              {{ u.isActive ? 'Aktywne' : 'Nieaktywne' }}
            </span>
          </td>
          <td>{{ u.lastSignInAt ? formatDateTime(u.lastSignInAt) : '—' }}</td>
          <td class="text-right">
            <div v-if="u.id !== me?.id" class="flex justify-end gap-2">
              <button
                type="button"
                class="btn btn-outline btn-sm"
                :disabled="busyId === u.id"
                @click="patch(u, { isActive: !u.isActive })"
              >
                {{ u.isActive ? 'Dezaktywuj' : 'Aktywuj' }}
              </button>
              <!-- aria-disabled zamiast disabled: przycisk dalej reaguje na najechanie i fokus, więc pokazuje powód -->
              <UTooltip
                text="Ma historię, można tylko dezaktywować."
                :disabled="!u.hasHistory"
                :delay-duration="100"
              >
                <button
                  type="button"
                  class="btn btn-danger btn-sm"
                  :disabled="busyId === u.id"
                  :aria-disabled="u.hasHistory"
                  :aria-label="'Usuń konto: ' + u.fullName"
                  @click="askDelete(u)"
                >
                  Usuń
                </button>
              </UTooltip>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="m-0 text-note text-muted">
    Nie możesz odebrać sobie roli ani dezaktywować lub usunąć własnego konta, więc w systemie zawsze
    jest administrator. Osoba z dezaktywowanym lub usuniętym kontem od razu traci dostęp.
  </p>

  <UserFormDialog v-model:open="dialog" @saved="onCreated" />
  <ConfirmDialog
    v-model:open="confirmDelete"
    title="Usunąć konto?"
    :message="`Konto ${toDelete?.fullName} (${toDelete?.email}) zostanie trwale usunięte. Ta osoba nie będzie mogła się zalogować.`"
    confirm-label="Tak, usuń konto"
    danger
    :busy="deleting"
    @confirm="remove"
  />
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import * as api from '@/api'
import type { StaffAccount, Role } from '@/types/domain'
import { useAuth } from '@/composables/useAuth'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import TableLoader from '@/components/TableLoader.vue'
import UserFormDialog from '@/components/UserFormDialog.vue'
import { formatDateTime } from '@/utils/dates'
import { errorMessage } from '@/utils/errors'

const toast = useToast()
const { user: me } = useAuth()
const users = ref<api.AccountListItem[]>([])
const loadState = ref<'loading' | 'ready' | 'failed'>('loading')
const dialog = ref(false)
const busyId = ref<string | null>(null)
const toDelete = ref<StaffAccount | null>(null)
const confirmDelete = ref(false)
const deleting = ref(false)

async function load() {
  users.value = await api.listAccounts()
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

async function onCreated(u: StaffAccount) {
  toast.add({
    title: `Utworzono konto: ${u.fullName}`,
    description: `Przekaż login ${u.email} i hasło tymczasowe tej osobie.`,
    color: 'success',
  })
  await load()
}

async function patch(u: StaffAccount, change: { role?: Role; isActive?: boolean }) {
  busyId.value = u.id
  try {
    await api.updateUser(u.id, change)
    toast.add({ title: 'Zapisano zmiany konta', color: 'success' })
  } catch (e) {
    toast.add({ title: errorMessage(e), color: 'error' })
  } finally {
    busyId.value = null
    await load()
  }
}

function askDelete(item: api.AccountListItem) {
  if (item.hasHistory) return
  toDelete.value = item
  confirmDelete.value = true
}
async function remove() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await api.deleteUser(toDelete.value.id)
    toast.add({ title: 'Usunięto konto', color: 'success' })
  } catch (e) {
    toast.add({ title: errorMessage(e), color: 'error' })
  } finally {
    deleting.value = false
    confirmDelete.value = false
    await load()
  }
}
</script>

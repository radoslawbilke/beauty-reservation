<script setup lang="ts">
import { onMounted, ref } from 'vue'
import * as api from '@/api'
import type { Profile, Role } from '@/types/domain'
import { useAuth } from '@/composables/useAuth'
import UserFormDialog from '@/components/UserFormDialog.vue'
import { formatDateTime } from '@/utils/dates'
import { errorMessage } from '@/utils/errors'

const toast = useToast()
const { user: me } = useAuth()
const users = ref<Profile[]>([])
const dialog = ref(false)
const busyId = ref<string | null>(null)

async function load() {
  users.value = await api.listProfiles()
}
onMounted(load)

async function onCreated(u: Profile) {
  toast.add({
    title: `Utworzono konto: ${u.fullName}`,
    description: `Przekaż login ${u.email} i hasło tymczasowe tej osobie.`,
    color: 'success',
  })
  await load()
}

async function patch(u: Profile, change: { role?: Role; isActive?: boolean }) {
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
</script>

<template>
  <header class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1.5">
      <h1 class="page-title">Konta</h1>
      <div class="text-base text-[#6B6C70]">
        Konta pracowników i administratorów. Kont nie usuwamy, bo są podpięte pod historię wizyt,
        tylko dezaktywujemy.
      </div>
    </div>
    <button type="button" class="btn btn-primary" @click="dialog = true">+ Nowe konto</button>
  </header>

  <div class="overflow-x-auto">
    <table class="tbl min-w-[720px]">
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
        <tr v-for="u in users" :key="u.id">
          <td class="font-medium !text-[#222325]">
            {{ u.fullName }}
            <span v-if="u.id === me?.id" class="text-[13px] font-normal text-[#6B6C70]">(Ty)</span>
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
            <button
              v-if="u.id !== me?.id"
              type="button"
              class="btn btn-sm"
              :class="u.isActive ? 'btn-danger' : 'btn-outline'"
              :disabled="busyId === u.id"
              @click="patch(u, { isActive: !u.isActive })"
            >
              {{ u.isActive ? 'Dezaktywuj' : 'Aktywuj' }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="m-0 text-[13px] text-[#6B6C70]">
    Nie możesz odebrać sobie roli ani dezaktywować własnego konta, więc w systemie zawsze jest
    administrator. Dezaktywowana osoba od razu traci dostęp.
  </p>

  <UserFormDialog v-model:open="dialog" @saved="onCreated" />
</template>

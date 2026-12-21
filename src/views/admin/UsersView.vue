<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import * as api from '@/api'
import type { Profile, Role } from '@/types/domain'
import { useAuth } from '@/composables/useAuth'
import { formatDateTime } from '@/utils/dates'
import { fieldErrors, newUserSchema } from '@/utils/schemas'
import { errorMessage } from '@/utils/errors'

const toast = useToast()
const { user: me } = useAuth()
const users = ref<Profile[]>([])
const form = reactive({ fullName: '', email: '', role: 'employee' as Role, password: '' })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const saving = ref(false)
const busyId = ref<string | null>(null)

async function load() {
  users.value = await api.listProfiles()
}
onMounted(load)

async function create() {
  serverError.value = ''
  const parsed = newUserSchema.safeParse(form)
  if (!parsed.success) {
    errors.value = fieldErrors(parsed.error)
    return
  }
  errors.value = {}
  saving.value = true
  try {
    const u = await api.createUser(parsed.data)
    toast.add({
      title: 'Konto utworzone',
      description: `Przekaż ${u.fullName} e-mail ${u.email} i hasło tymczasowe.`,
      color: 'success',
    })
    Object.assign(form, { fullName: '', email: '', role: 'employee', password: '' })
    await load()
  } catch (e) {
    serverError.value = errorMessage(e)
  } finally {
    saving.value = false
  }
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
  <header class="flex flex-col gap-1.5">
    <h1 class="page-title">Konta</h1>
    <div class="text-base text-[#6B6C70]">
      Konta pracowników i administratorów. Kont nie usuwamy, bo są podpięte pod historię wizyt,
      tylko dezaktywujemy.
    </div>
  </header>

  <div class="flex flex-wrap items-start gap-6">
    <div class="min-w-0 flex-[999_1_560px] overflow-x-auto">
      <table class="tbl min-w-[640px]">
        <thead>
          <tr>
            <th scope="col">Osoba</th>
            <th scope="col">Rola</th>
            <th scope="col">Status</th>
            <th scope="col">Ostatnie logowanie</th>
            <th scope="col"><span class="sr-only">Akcje</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td>
              <div class="font-medium text-[#222325]">
                {{ u.fullName }}
                <span v-if="u.id === me?.id" class="text-[13px] text-[#6B6C70]">(Ty)</span>
              </div>
              <div class="text-[13px] text-[#6B6C70]">{{ u.email }}</div>
            </td>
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
      <p class="mt-3 text-[13px] text-[#6B6C70]">
        Nie możesz odebrać sobie roli ani dezaktywować własnego konta, więc w systemie zawsze jest
        administrator.
      </p>
    </div>

    <form
      class="panel box-border flex flex-[1_1_320px] flex-col gap-5 p-7"
      novalidate
      @submit.prevent="create"
    >
      <h2 class="!m-0 !text-base !tracking-[3px]">Nowe konto</h2>
      <div v-if="serverError" role="alert" class="alert-error">{{ serverError }}</div>
      <div class="flex flex-col gap-2">
        <label class="lbl" for="u-name">Imię i nazwisko</label>
        <input id="u-name" v-model="form.fullName" class="fld" :aria-invalid="!!errors.fullName" />
        <span v-if="errors.fullName" class="text-sm text-[#A3401F]">{{ errors.fullName }}</span>
      </div>
      <div class="flex flex-col gap-2">
        <label class="lbl" for="u-email">E-mail</label>
        <input
          id="u-email"
          v-model="form.email"
          class="fld"
          type="email"
          :aria-invalid="!!errors.email"
        />
        <span v-if="errors.email" class="text-sm text-[#A3401F]">{{ errors.email }}</span>
      </div>
      <div class="flex flex-col gap-2">
        <label class="lbl" for="u-role">Rola</label>
        <select id="u-role" v-model="form.role" class="fld">
          <option value="employee">Pracownik</option>
          <option value="admin">Administrator</option>
        </select>
      </div>
      <div class="flex flex-col gap-2">
        <label class="lbl" for="u-pass">Hasło tymczasowe</label>
        <input
          id="u-pass"
          v-model="form.password"
          class="fld"
          type="text"
          autocomplete="new-password"
          :aria-invalid="!!errors.password"
        />
        <span v-if="errors.password" class="text-sm text-[#A3401F]">{{ errors.password }}</span>
      </div>
      <button type="submit" class="btn btn-primary" :disabled="saving">Utwórz konto</button>
      <span class="text-[13px] leading-normal text-[#6B6C70]">
        Wysyłki e-maili nie ma: przekaż pracownikowi login i hasło osobiście.
      </span>
    </form>
  </div>
</template>

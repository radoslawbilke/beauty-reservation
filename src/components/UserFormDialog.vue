<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import * as api from '@/api'
import type { Profile, Role } from '@/types/domain'
import { fieldErrors, newUserSchema } from '@/utils/schemas'
import { errorMessage } from '@/utils/errors'
import { modalClose, modalUi } from '@/utils/modal'

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [user: Profile] }>()

const form = reactive({ fullName: '', email: '', role: 'employee' as Role, password: '' })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const saving = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  Object.assign(form, { fullName: '', email: '', role: 'employee', password: '' })
  errors.value = {}
  serverError.value = ''
})

async function submit() {
  serverError.value = ''
  const parsed = newUserSchema.safeParse(form)
  if (!parsed.success) {
    errors.value = fieldErrors(parsed.error)
    return
  }
  errors.value = {}
  saving.value = true
  try {
    const user = await api.createUser(parsed.data)
    emit('saved', user)
    open.value = false
  } catch (e) {
    serverError.value = errorMessage(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Nowe konto"
    description="Administracja · konta"
    :close="modalClose"
    :ui="modalUi()"
  >
    <template #body>
      <form id="user-form" class="flex flex-col gap-5" novalidate @submit.prevent="submit">
        <div v-if="serverError" role="alert" class="alert-error">{{ serverError }}</div>
        <div class="flex flex-col gap-2">
          <label class="lbl" for="uf-name">Imię i nazwisko</label>
          <input
            id="uf-name"
            v-model="form.fullName"
            class="fld"
            :aria-invalid="!!errors.fullName"
          />
          <span v-if="errors.fullName" class="text-sm text-[#A3401F]">{{ errors.fullName }}</span>
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-2">
            <label class="lbl" for="uf-email">E-mail</label>
            <input
              id="uf-email"
              v-model="form.email"
              class="fld"
              type="email"
              autocomplete="off"
              :aria-invalid="!!errors.email"
            />
            <span v-if="errors.email" class="text-sm text-[#A3401F]">{{ errors.email }}</span>
          </div>
          <div class="flex flex-col gap-2">
            <label class="lbl" for="uf-role">Rola</label>
            <select id="uf-role" v-model="form.role" class="fld">
              <option value="employee">Pracownik</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
        </div>
        <div class="flex flex-col gap-2">
          <label class="lbl" for="uf-pass">Hasło tymczasowe</label>
          <input
            id="uf-pass"
            v-model="form.password"
            class="fld"
            type="text"
            autocomplete="new-password"
            placeholder="min. 8 znaków"
            :aria-invalid="!!errors.password"
          />
          <span v-if="errors.password" class="text-sm text-[#A3401F]">{{ errors.password }}</span>
        </div>
        <p class="m-0 text-[13px] leading-normal text-[#6B6C70]">
          Wysyłki e-maili nie ma: przekaż pracownikowi login i hasło tymczasowe osobiście.
        </p>
      </form>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-3">
        <button type="button" class="btn btn-outline" @click="open = false">Anuluj</button>
        <button type="submit" form="user-form" class="btn btn-primary" :disabled="saving">
          Utwórz konto
        </button>
      </div>
    </template>
  </UModal>
</template>

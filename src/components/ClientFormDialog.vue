<template>
  <UModal
    v-model:open="open"
    :title="client ? 'Edycja klienta' : 'Nowy klient'"
    description="Karta klienta"
    :close="modalClose"
    :ui="modalUi()"
  >
    <template #body>
      <form id="client-form" class="flex flex-col gap-5" novalidate @submit.prevent="submit">
        <div v-if="serverError" role="alert" class="alert-error">{{ serverError }}</div>
        <p class="m-0 text-sm text-muted">Imię i nazwisko oraz telefon lub e-mail są wymagane.</p>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-2">
            <label class="lbl" for="cf-first">Imię</label>
            <input
              id="cf-first"
              v-model="form.firstName"
              class="fld"
              :aria-invalid="!!errors.firstName"
              autocomplete="off"
            />
            <span v-if="errors.firstName" class="text-sm text-danger">{{ errors.firstName }}</span>
          </div>
          <div class="flex flex-col gap-2">
            <label class="lbl" for="cf-last">Nazwisko</label>
            <input
              id="cf-last"
              v-model="form.lastName"
              class="fld"
              :aria-invalid="!!errors.lastName"
              autocomplete="off"
            />
            <span v-if="errors.lastName" class="text-sm text-danger">{{ errors.lastName }}</span>
          </div>
          <div class="flex flex-col gap-2">
            <label class="lbl" for="cf-phone">Telefon</label>
            <input
              id="cf-phone"
              :value="form.phone"
              class="fld"
              type="tel"
              inputmode="numeric"
              autocomplete="off"
              :aria-invalid="!!errors.phone"
              @input="onPhoneInput"
            />
            <span v-if="errors.phone" class="text-sm text-danger">{{ errors.phone }}</span>
          </div>
          <div class="flex flex-col gap-2">
            <label class="lbl" for="cf-email">E-mail</label>
            <input
              id="cf-email"
              v-model="form.email"
              class="fld"
              type="email"
              autocomplete="off"
              :aria-invalid="!!errors.email"
            />
            <span v-if="errors.email" class="text-sm text-danger">{{ errors.email }}</span>
          </div>
        </div>
        <div class="flex flex-col gap-2">
          <label class="lbl" for="cf-notes">Notatka</label>
          <textarea id="cf-notes" v-model="form.notes" class="fld" rows="3"></textarea>
        </div>
      </form>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-3">
        <button type="button" class="btn btn-outline" @click="open = false">Anuluj</button>
        <button type="submit" form="client-form" class="btn btn-primary" :disabled="saving">
          {{ client ? 'Zapisz zmiany' : 'Dodaj klienta' }}
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import * as api from '@/api'
import type { Client } from '@/types/domain'
import { clientSchema, fieldErrors } from '@/utils/schemas'
import { errorMessage } from '@/utils/errors'
import { modalClose, modalUi } from '@/utils/modal'

const props = defineProps<{ client?: Client | null }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [client: Client] }>()

const form = reactive({ firstName: '', lastName: '', phone: '', email: '', notes: '' })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const saving = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  const c = props.client
  Object.assign(form, {
    firstName: c?.firstName ?? '',
    lastName: c?.lastName ?? '',
    phone: c?.phone ?? '',
    email: c?.email ?? '',
    notes: c?.notes ?? '',
  })
  errors.value = {}
  serverError.value = ''
})

/** Telefon: zostają same cyfry, także po wklejeniu; kursor nie skacze na koniec. */
function onPhoneInput(event: Event) {
  const el = event.target as HTMLInputElement
  const digits = el.value.replace(/\D/g, '')
  if (digits !== el.value) {
    const caret = el.value.slice(0, el.selectionStart ?? undefined).replace(/\D/g, '').length
    el.value = digits
    el.setSelectionRange(caret, caret)
  }
  form.phone = digits
}

async function submit() {
  const parsed = clientSchema.safeParse(form)
  if (!parsed.success) {
    errors.value = fieldErrors(parsed.error)
    return
  }
  errors.value = {}
  saving.value = true
  try {
    const saved = props.client
      ? await api.updateClient(props.client.id, parsed.data)
      : await api.createClient(parsed.data)
    emit('saved', saved)
    open.value = false
  } catch (e) {
    serverError.value = errorMessage(e)
  } finally {
    saving.value = false
  }
}
</script>

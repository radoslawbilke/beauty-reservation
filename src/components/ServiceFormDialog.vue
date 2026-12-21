<template>
  <UModal
    v-model:open="open"
    :title="service ? 'Edycja usługi' : 'Nowa usługa'"
    description="Administracja · usługi"
    :close="modalClose"
    :ui="modalUi()"
  >
    <template #body>
      <form id="service-form" class="flex flex-col gap-5" novalidate @submit.prevent="submit">
        <div v-if="serverError" role="alert" class="alert-error">{{ serverError }}</div>
        <div class="flex flex-col gap-2">
          <label class="lbl" for="sf-name">Nazwa</label>
          <input id="sf-name" v-model="form.name" class="fld" :aria-invalid="!!errors.name" />
          <span v-if="errors.name" class="text-sm text-[#A3401F]">{{ errors.name }}</span>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div class="flex flex-col gap-2">
            <label class="lbl" for="sf-dur">Czas (min)</label>
            <input
              id="sf-dur"
              v-model="form.duration"
              class="fld"
              inputmode="numeric"
              placeholder="np. 60"
              :aria-invalid="!!errors.durationMinutes"
            />
            <span v-if="errors.durationMinutes" class="text-sm text-[#A3401F]">{{
              errors.durationMinutes
            }}</span>
          </div>
          <div class="flex flex-col gap-2">
            <label class="lbl" for="sf-price">Cena (zł)</label>
            <input
              id="sf-price"
              v-model="form.price"
              class="fld"
              inputmode="decimal"
              placeholder="np. 120,00"
              :aria-invalid="!!errors.price"
            />
            <span v-if="errors.price" class="text-sm text-[#A3401F]">{{ errors.price }}</span>
          </div>
        </div>
        <label v-if="service" class="flex min-h-11 items-center gap-2 text-[15px]">
          <input v-model="form.isActive" type="checkbox" class="size-[18px] accent-[#222325]" />
          Aktywna (można ją wybrać przy nowej wizycie)
        </label>
        <p class="m-0 text-[13px] leading-normal text-[#6B6C70]">
          Czas trwania to wielokrotność 15 minut (15–480). Usług użytych w wizytach nie usuwamy,
          tylko wyłączamy. Zmiana ceny nie zmienia ceny już umówionych wizyt.
        </p>
      </form>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-3">
        <button type="button" class="btn btn-outline" @click="open = false">Anuluj</button>
        <button type="submit" form="service-form" class="btn btn-primary" :disabled="saving">
          {{ service ? 'Zapisz zmiany' : 'Dodaj usługę' }}
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import * as api from '@/api'
import type { Service } from '@/types/domain'
import { fieldErrors, parseDecimal, serviceSchema } from '@/utils/schemas'
import { errorMessage } from '@/utils/errors'
import { modalClose, modalUi } from '@/utils/modal'

const props = defineProps<{ service?: Service | null }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [service: Service] }>()

const form = reactive({ name: '', duration: '', price: '', isActive: true })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const saving = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  const s = props.service
  Object.assign(form, {
    name: s?.name ?? '',
    duration: s ? String(s.durationMinutes) : '',
    price: s ? s.price.toFixed(2).replace('.', ',') : '',
    isActive: s?.isActive ?? true,
  })
  errors.value = {}
  serverError.value = ''
})

async function submit() {
  const parsed = serviceSchema.safeParse({
    name: form.name,
    durationMinutes: form.duration === '' ? undefined : Number(form.duration),
    price: form.price === '' ? undefined : parseDecimal(form.price),
    isActive: form.isActive,
  })
  if (!parsed.success) {
    errors.value = fieldErrors(parsed.error)
    return
  }
  errors.value = {}
  saving.value = true
  try {
    const saved = props.service
      ? await api.updateService(props.service.id, parsed.data)
      : await api.createService(parsed.data)
    emit('saved', saved)
    open.value = false
  } catch (e) {
    serverError.value = errorMessage(e)
  } finally {
    saving.value = false
  }
}
</script>

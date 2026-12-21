<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import * as api from '@/api'
import type { Service } from '@/types/domain'
import { formatPrice } from '@/utils/money'
import { fieldErrors, parseDecimal, serviceSchema } from '@/utils/schemas'
import { errorMessage } from '@/utils/errors'

const toast = useToast()
const services = ref<Service[]>([])
const editing = ref<Service | null>(null)
const form = reactive({ name: '', duration: '', price: '', isActive: true })
const errors = ref<Record<string, string>>({})
const saving = ref(false)

async function load() {
  services.value = await api.listServices()
}
onMounted(load)

function reset() {
  editing.value = null
  Object.assign(form, { name: '', duration: '', price: '', isActive: true })
  errors.value = {}
}

function edit(s: Service) {
  editing.value = s
  Object.assign(form, {
    name: s.name,
    duration: String(s.durationMinutes),
    price: s.price.toFixed(2).replace('.', ','),
    isActive: s.isActive,
  })
  errors.value = {}
}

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
  saving.value = true
  try {
    if (editing.value) await api.updateService(editing.value.id, parsed.data)
    else await api.createService(parsed.data)
    toast.add({ title: editing.value ? 'Zapisano usługę' : 'Dodano usługę', color: 'success' })
    reset()
    await load()
  } catch (e) {
    toast.add({ title: errorMessage(e), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <header class="flex flex-col gap-1.5">
    <h1 class="page-title">Usługi</h1>
    <div class="text-base text-[#6B6C70]">
      Cennik i czasy zabiegów. Pracownicy widzą tę listę, ale nie mogą jej zmieniać.
    </div>
  </header>

  <div class="flex flex-wrap items-start gap-6">
    <div class="min-w-0 flex-[999_1_520px] overflow-x-auto">
      <table class="tbl min-w-[560px]">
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
          <tr v-for="s in services" :key="s.id" :class="{ 'bg-[#FBF6F0]': editing?.id === s.id }">
            <td class="font-medium !text-[#222325]">{{ s.name }}</td>
            <td>{{ s.durationMinutes }} min</td>
            <td>{{ formatPrice(s.price) }}</td>
            <td>
              <span class="badge" :class="s.isActive ? 'badge-ok' : 'badge-muted'">
                {{ s.isActive ? 'Aktywna' : 'Wyłączona' }}
              </span>
            </td>
            <td class="text-right">
              <button type="button" class="btn btn-outline btn-sm" @click="edit(s)">Edytuj</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <form
      class="panel box-border flex flex-[1_1_320px] flex-col gap-5 p-7"
      novalidate
      @submit.prevent="submit"
    >
      <h2 class="!m-0 !text-base !tracking-[3px]">
        {{ editing ? 'Edycja usługi' : 'Nowa usługa' }}
      </h2>
      <div class="flex flex-col gap-2">
        <label class="lbl" for="sname">Nazwa</label>
        <input id="sname" v-model="form.name" class="fld" :aria-invalid="!!errors.name" />
        <span v-if="errors.name" class="text-sm text-[#A3401F]">{{ errors.name }}</span>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div class="flex flex-col gap-2">
          <label class="lbl" for="sdur">Czas (min)</label>
          <input
            id="sdur"
            v-model="form.duration"
            class="fld"
            inputmode="numeric"
            :aria-invalid="!!errors.durationMinutes"
            aria-describedby="sdur-err"
          />
        </div>
        <div class="flex flex-col gap-2">
          <label class="lbl" for="sprice">Cena (zł)</label>
          <input
            id="sprice"
            v-model="form.price"
            class="fld"
            inputmode="decimal"
            :aria-invalid="!!errors.price"
          />
        </div>
      </div>
      <span
        v-if="errors.durationMinutes || errors.price"
        id="sdur-err"
        class="-mt-2 text-sm text-[#A3401F]"
      >
        {{ errors.durationMinutes || errors.price }}
      </span>
      <label v-if="editing" class="flex min-h-11 items-center gap-2 text-[15px]">
        <input v-model="form.isActive" type="checkbox" class="size-[18px] accent-[#222325]" />
        Aktywna (można ją wybrać przy nowej wizycie)
      </label>
      <div class="flex flex-wrap gap-3">
        <button type="submit" class="btn btn-primary flex-1" :disabled="saving">
          {{ editing ? 'Zapisz zmiany' : 'Dodaj usługę' }}
        </button>
        <button v-if="editing" type="button" class="btn btn-outline" @click="reset">Anuluj</button>
      </div>
      <span class="text-[13px] leading-normal text-[#6B6C70]">
        Usług użytych w wizytach nie usuwamy, tylko wyłączamy. Zmiana ceny nie zmienia ceny już
        umówionych wizyt.
      </span>
    </form>
  </div>
</template>

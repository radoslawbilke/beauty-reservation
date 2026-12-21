<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import * as api from '@/api'
import type { Pregnancy, Profile, Questionnaire, QuestionnaireInput } from '@/types/domain'
import { formatDateTime } from '@/utils/dates'
import { errorMessage } from '@/utils/errors'

const props = defineProps<{
  clientId: string
  questionnaire: Questionnaire | null
  profiles: Profile[]
}>()
const emit = defineEmits<{ saved: [q: Questionnaire] }>()
const toast = useToast()

type BoolKey = 'hasAllergies' | 'takesMedication' | 'hasChronicDisease' | 'hasSkinIssues'
type DetailKey =
  'allergiesDetails' | 'medicationDetails' | 'chronicDiseaseDetails' | 'skinIssuesDetails'

const QUESTIONS: { key: BoolKey; details: DetailKey; text: string }[] = [
  {
    key: 'hasAllergies',
    details: 'allergiesDetails',
    text: 'Czy ma Pan/Pani alergie (np. na kosmetyki, lateks, leki)?',
  },
  {
    key: 'takesMedication',
    details: 'medicationDetails',
    text: 'Czy przyjmuje Pan/Pani na stałe leki?',
  },
  {
    key: 'hasChronicDisease',
    details: 'chronicDiseaseDetails',
    text: 'Czy choruje Pan/Pani przewlekle (np. cukrzyca, choroby serca, epilepsja)?',
  },
  {
    key: 'hasSkinIssues',
    details: 'skinIssuesDetails',
    text: 'Czy w miejscu zabiegu są zmiany skórne, stany zapalne lub świeże blizny?',
  },
]
const PREGNANCY_Q = 'Czy jest Pani w ciąży lub karmi piersią?'
const PREGNANCY_LABEL: Record<Pregnancy, string> = { yes: 'Tak', no: 'Nie', na: 'Nie dotyczy' }

const editing = ref(false)
const saving = ref(false)
const error = ref('')

const empty: QuestionnaireInput = {
  hasAllergies: false,
  allergiesDetails: '',
  takesMedication: false,
  medicationDetails: '',
  hasChronicDisease: false,
  chronicDiseaseDetails: '',
  pregnancy: 'no',
  hasSkinIssues: false,
  skinIssuesDetails: '',
}
const form = reactive<QuestionnaireInput>({ ...empty })

// kolejność jak w docs/01-requirements.md: pytanie o ciążę jest czwarte
const rows = computed(() => {
  const q = props.questionnaire
  if (!q) return []
  const yesNo = QUESTIONS.map((x) => ({
    text: x.text,
    answer: q[x.key] ? 'Tak' : 'Nie',
    yes: q[x.key],
    details: q[x.details],
  }))
  const preg = {
    text: PREGNANCY_Q,
    answer: PREGNANCY_LABEL[q.pregnancy],
    yes: q.pregnancy === 'yes',
    details: '',
  }
  return [...yesNo.slice(0, 3), preg, yesNo[3]!]
})

const updatedBy = computed(
  () => props.profiles.find((p) => p.id === props.questionnaire?.updatedBy)?.fullName,
)

function startEdit() {
  const q = props.questionnaire
  Object.assign(form, q ? { ...empty, ...q } : empty)
  error.value = ''
  editing.value = true
}

async function save() {
  saving.value = true
  error.value = ''
  try {
    const input: QuestionnaireInput = { ...form }
    for (const x of QUESTIONS) if (!input[x.key]) input[x.details] = ''
    const saved = await api.saveQuestionnaire(props.clientId, input)
    emit('saved', saved)
    editing.value = false
    toast.add({ title: 'Wywiad zapisany', color: 'success' })
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="panel flex flex-[999_1_480px] flex-col gap-5 p-7">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="section-title">Wywiad zdrowotny</h2>
      <span class="badge badge-danger">Dane wrażliwe · tylko dla personelu</span>
    </div>

    <!-- podgląd -->
    <template v-if="!editing">
      <div v-if="questionnaire" class="flex flex-col">
        <div
          v-for="r in rows"
          :key="r.text"
          class="flex gap-4 border-b border-[#EFEBE6] py-3.5 last:border-b-0"
        >
          <span
            class="badge h-fit w-[92px] flex-none text-center"
            :class="r.yes ? 'badge-gold' : 'badge-muted'"
          >
            {{ r.answer }}
          </span>
          <div class="flex flex-col gap-1">
            <span class="text-[15px] text-[#222325]">{{ r.text }}</span>
            <span v-if="r.details" class="text-[15px] text-[#36373A]">{{ r.details }}</span>
          </div>
        </div>
      </div>
      <div v-else class="alert-warn">
        Wywiad nie został jeszcze wypełniony. Uzupełnij go przed pierwszym zabiegiem.
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E4E0] pt-4">
        <span class="text-[13px] text-[#6B6C70]">
          <template v-if="questionnaire">
            Zaktualizowano {{ formatDateTime(questionnaire.updatedAt)
            }}<template v-if="updatedBy"> przez {{ updatedBy }}</template>
          </template>
        </span>
        <button type="button" class="btn btn-outline btn-sm" @click="startEdit">
          {{ questionnaire ? 'Edytuj wywiad' : 'Wypełnij wywiad' }}
        </button>
      </div>
    </template>

    <!-- edycja -->
    <form v-else class="flex flex-col gap-5" @submit.prevent="save">
      <div v-if="error" role="alert" class="alert-error">{{ error }}</div>
      <fieldset
        v-for="(x, i) in QUESTIONS.slice(0, 3)"
        :key="x.key"
        class="m-0 flex flex-col gap-2 border-0 border-b border-[#EFEBE6] p-0 pb-4"
      >
        <legend class="pb-2 text-[15px] text-[#222325]">{{ i + 1 }}. {{ x.text }}</legend>
        <div class="flex gap-6">
          <label class="flex min-h-11 items-center gap-2"
            ><input v-model="form[x.key]" type="radio" :value="true" class="accent-[#222325]" />
            Tak</label
          >
          <label class="flex min-h-11 items-center gap-2"
            ><input v-model="form[x.key]" type="radio" :value="false" class="accent-[#222325]" />
            Nie</label
          >
        </div>
        <input
          v-if="form[x.key]"
          v-model="form[x.details]"
          class="fld"
          :aria-label="'Szczegóły: ' + x.text"
          placeholder="Opis"
        />
      </fieldset>

      <fieldset class="m-0 flex flex-col gap-2 border-0 border-b border-[#EFEBE6] p-0 pb-4">
        <legend class="pb-2 text-[15px] text-[#222325]">4. {{ PREGNANCY_Q }}</legend>
        <div class="flex flex-wrap gap-6">
          <label
            v-for="(label, val) in PREGNANCY_LABEL"
            :key="val"
            class="flex min-h-11 items-center gap-2"
          >
            <input v-model="form.pregnancy" type="radio" :value="val" class="accent-[#222325]" />
            {{ label }}
          </label>
        </div>
      </fieldset>

      <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
        <legend class="pb-2 text-[15px] text-[#222325]">5. {{ QUESTIONS[3]!.text }}</legend>
        <div class="flex gap-6">
          <label class="flex min-h-11 items-center gap-2"
            ><input
              v-model="form.hasSkinIssues"
              type="radio"
              :value="true"
              class="accent-[#222325]"
            />
            Tak</label
          >
          <label class="flex min-h-11 items-center gap-2"
            ><input
              v-model="form.hasSkinIssues"
              type="radio"
              :value="false"
              class="accent-[#222325]"
            />
            Nie</label
          >
        </div>
        <input
          v-if="form.hasSkinIssues"
          v-model="form.skinIssuesDetails"
          class="fld"
          aria-label="Szczegóły zmian skórnych"
          placeholder="Opis"
        />
      </fieldset>

      <div class="flex flex-wrap justify-end gap-3">
        <button type="button" class="btn btn-outline" @click="editing = false">Anuluj</button>
        <button type="submit" class="btn btn-primary" :disabled="saving">Zapisz wywiad</button>
      </div>
    </form>
  </section>
</template>

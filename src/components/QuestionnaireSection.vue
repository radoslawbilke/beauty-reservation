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
            <span v-if="r.details" class="text-[15px] whitespace-pre-line text-[#36373A]">{{
              r.details
            }}</span>
          </div>
        </div>
        <div v-if="questionnaire.additionalInfo" class="flex flex-col gap-1.5 bg-[#FBF9F7] p-4">
          <span class="lbl !text-[10px] !text-[#6B6C70]">Inne informacje</span>
          <span class="text-[15px] whitespace-pre-line text-[#36373A]">{{
            questionnaire.additionalInfo
          }}</span>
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
        v-for="(q, i) in EDIT_ORDER"
        :key="q.id"
        class="m-0 flex flex-col gap-2 border-0 border-b border-[#EFEBE6] p-0 pb-4"
      >
        <legend class="pb-2 text-[15px] text-[#222325]">{{ i + 1 }}. {{ q.text }}</legend>
        <div class="flex flex-wrap gap-6">
          <template v-if="q.kind === 'bool'">
            <label class="flex min-h-11 items-center gap-2">
              <input v-model="form[q.key]" type="radio" :value="true" class="accent-[#222325]" />
              Tak
            </label>
            <label class="flex min-h-11 items-center gap-2">
              <input v-model="form[q.key]" type="radio" :value="false" class="accent-[#222325]" />
              Nie
            </label>
          </template>
          <template v-else>
            <label
              v-for="(label, val) in PREGNANCY_LABEL"
              :key="val"
              class="flex min-h-11 items-center gap-2"
            >
              <input v-model="form.pregnancy" type="radio" :value="val" class="accent-[#222325]" />
              {{ label }}
            </label>
          </template>
        </div>
        <input
          v-model="form[q.details]"
          class="fld"
          maxlength="500"
          :aria-label="'Uwagi: ' + q.text"
          :placeholder="isYes(q) ? 'Opisz szczegóły' : 'Uwagi (opcjonalnie)'"
        />
      </fieldset>

      <div class="flex flex-col gap-2">
        <label class="lbl" for="q-additional">Inne informacje</label>
        <textarea
          id="q-additional"
          v-model="form.additionalInfo"
          class="fld min-h-24 py-3"
          maxlength="2000"
          placeholder="Np. przebyte zabiegi, przeciwwskazania spoza listy, preferencje klienta"
        ></textarea>
      </div>

      <div class="flex flex-wrap justify-end gap-3">
        <button type="button" class="btn btn-outline" @click="editing = false">Anuluj</button>
        <button type="submit" class="btn btn-primary" :disabled="saving">Zapisz wywiad</button>
      </div>
    </form>
  </section>
</template>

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
  | 'allergiesDetails'
  | 'medicationDetails'
  | 'chronicDiseaseDetails'
  | 'pregnancyDetails'
  | 'skinIssuesDetails'

type Question =
  | { kind: 'bool'; id: string; key: BoolKey; details: DetailKey; text: string }
  | { kind: 'pregnancy'; id: string; details: DetailKey; text: string }

const PREGNANCY_LABEL: Record<Pregnancy, string> = { yes: 'Tak', no: 'Nie', na: 'Nie dotyczy' }

// kolejność jak w docs/01-requirements.md: pytanie o ciążę jest czwarte
const EDIT_ORDER: Question[] = [
  {
    kind: 'bool',
    id: 'allergies',
    key: 'hasAllergies',
    details: 'allergiesDetails',
    text: 'Czy ma Pan/Pani alergie (np. na kosmetyki, lateks, leki)?',
  },
  {
    kind: 'bool',
    id: 'medication',
    key: 'takesMedication',
    details: 'medicationDetails',
    text: 'Czy przyjmuje Pan/Pani na stałe leki?',
  },
  {
    kind: 'bool',
    id: 'chronic',
    key: 'hasChronicDisease',
    details: 'chronicDiseaseDetails',
    text: 'Czy choruje Pan/Pani przewlekle (np. cukrzyca, choroby serca, epilepsja)?',
  },
  {
    kind: 'pregnancy',
    id: 'pregnancy',
    details: 'pregnancyDetails',
    text: 'Czy jest Pani w ciąży lub karmi piersią?',
  },
  {
    kind: 'bool',
    id: 'skin',
    key: 'hasSkinIssues',
    details: 'skinIssuesDetails',
    text: 'Czy w miejscu zabiegu są zmiany skórne, stany zapalne lub świeże blizny?',
  },
]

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
  pregnancyDetails: '',
  hasSkinIssues: false,
  skinIssuesDetails: '',
  additionalInfo: '',
}
const form = reactive<QuestionnaireInput>({ ...empty })

const isYes = (q: Question, src: QuestionnaireInput = form) =>
  q.kind === 'bool' ? src[q.key] : src.pregnancy === 'yes'

const rows = computed(() => {
  const q = props.questionnaire
  if (!q) return []
  return EDIT_ORDER.map((x) => ({
    text: x.text,
    answer: x.kind === 'bool' ? (q[x.key] ? 'Tak' : 'Nie') : PREGNANCY_LABEL[q.pregnancy],
    yes: isYes(x, q),
    details: q[x.details] ?? '',
  }))
})

const updatedBy = computed(
  () => props.profiles.find((p) => p.id === props.questionnaire?.updatedBy)?.fullName,
)

function startEdit() {
  const q = props.questionnaire
  // starsze wpisy mogą nie mieć nowych pól, więc uzupełniamy je pustymi wartościami
  Object.assign(form, q ? { ...empty, ...q } : empty)
  error.value = ''
  editing.value = true
}

async function save() {
  saving.value = true
  error.value = ''
  try {
    const input: QuestionnaireInput = { ...form }
    for (const x of EDIT_ORDER) input[x.details] = input[x.details].trim()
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

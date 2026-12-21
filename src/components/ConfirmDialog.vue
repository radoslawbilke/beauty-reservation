<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="eyebrow"
    :close="modalClose"
    :ui="modalUi('max-w-120')"
  >
    <template #body>
      <p class="m-0 text-body leading-normal text-ink-soft">{{ message }}</p>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-3">
        <button type="button" class="btn btn-outline" @click="open = false">
          {{ cancelLabel }}
        </button>
        <button
          type="button"
          class="btn"
          :class="danger ? 'btn-danger-solid' : 'btn-primary'"
          :disabled="busy"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </button>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { modalClose, modalUi } from '@/utils/modal'

// Potwierdzenie nieodwracalnej akcji. Rodzic sam zamyka okno po udanej operacji.
withDefaults(
  defineProps<{
    title: string
    message: string
    confirmLabel: string
    cancelLabel?: string
    eyebrow?: string
    danger?: boolean
    busy?: boolean
  }>(),
  { cancelLabel: 'Wróć', eyebrow: 'Potwierdzenie', danger: false, busy: false },
)
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ confirm: [] }>()
</script>

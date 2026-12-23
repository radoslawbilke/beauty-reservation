<template>
  <tr>
    <td :colspan="columns" class="!py-10 text-center text-muted">
      <template v-if="failed">Nie udało się wczytać danych. Odśwież stronę.</template>
      <span v-else class="spinner" role="status" aria-label="Wczytywanie danych"></span>
    </td>
  </tr>
</template>

<script setup lang="ts">
// Wiersz w <tbody>, dopóki tabela czeka na dane (albo komunikat, gdy się nie wczytały).
defineProps<{ columns: number; failed?: boolean }>()
</script>

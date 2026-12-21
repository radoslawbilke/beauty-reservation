<template>
  <UApp :locale="pl">
    <RouterView />
  </UApp>
</template>

<script setup lang="ts">
import { pl } from '@nuxt/ui/locale'
</script>

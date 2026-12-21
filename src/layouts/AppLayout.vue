<template>
  <!-- Szkielet ekranów po zalogowaniu: menu po lewej, aktualny ekran z routera po prawej -->
  <div class="flex min-h-screen flex-wrap bg-[#F9F8F7]">
    <AppSidebar />
    <main class="box-border flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-5 py-8 md:px-10">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import AppSidebar from '@/components/AppSidebar.vue'
</script>

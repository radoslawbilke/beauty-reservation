<script setup lang="ts"></script>

<template>
  <main class="mx-auto max-w-3xl space-y-8 p-8">
    <p class="label-caps">Gabinet kosmetyczny</p>
    <h1 class="text-2xl">Beauty Reservation</h1>

    <UCard>
      <template #header>
        <h2 class="text-sm">Podgląd motywu</h2>
      </template>
      <div class="space-y-4">
        <p>Tekst podstawowy w League Spartan. <span class="text-muted">Opis pomocniczy.</span></p>
        <UFormField label="E-mail">
          <UInput placeholder="pracownik@demo.local" class="w-full" />
        </UFormField>
        <div class="flex flex-wrap gap-3">
          <UButton label="Zapisz" />
          <UButton label="Anuluj" variant="outline" />
          <UButton label="Anuluj wizytę" color="error" variant="soft" />
        </div>
        <div class="flex gap-3 text-sm">
          <span class="bg-beige px-3 py-2">10:00 Manicure</span>
          <span class="bg-peach px-3 py-2">11:00 Henna</span>
        </div>
      </div>
    </UCard>
  </main>
</template>

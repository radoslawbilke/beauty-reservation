<template>
  <nav
    aria-label="Menu główne"
    class="box-border flex max-w-full layout-sidebar flex-col gap-8 border-r border-line bg-white px-6 py-8 lg:max-w-65"
  >
    <RouterLink
      to="/calendar"
      class="font-display text-base leading-snug font-light tracking-title text-ink uppercase no-underline"
    >
      Beauty<br />Reservation
    </RouterLink>

    <div class="flex flex-col gap-1">
      <RouterLink to="/calendar" :class="linkClass" :active-class="activeClass"
        >Kalendarz</RouterLink
      >
      <RouterLink to="/clients" :class="linkClass" :active-class="activeClass">Klienci</RouterLink>
    </div>

    <div v-if="isAdmin" class="flex flex-col gap-1">
      <div class="section-title px-4 pb-2 !text-tag">Administracja</div>
      <RouterLink to="/admin/services" :class="linkClass" :active-class="activeClass"
        >Usługi</RouterLink
      >
      <RouterLink to="/admin/hours" :class="linkClass" :active-class="activeClass"
        >Godziny pracy</RouterLink
      >
      <RouterLink to="/admin/users" :class="linkClass" :active-class="activeClass"
        >Konta</RouterLink
      >
    </div>

    <div class="mt-auto flex flex-col gap-1 border-t border-line pt-6">
      <div class="text-body font-medium text-ink">{{ user?.fullName }}</div>
      <div class="text-note text-muted">{{ isAdmin ? 'Administrator' : 'Pracownik' }}</div>
      <button
        type="button"
        class="mt-2 min-h-11 cursor-pointer self-start text-left text-sm text-gold-700 underline hover:text-ink"
        @click="logout"
      >
        Wyloguj
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

const { user, isAdmin, signOut } = useAuth()
const router = useRouter()

async function logout() {
  await signOut()
  router.push({ name: 'login' })
}

const linkClass =
  'block rounded-md px-4 py-3 font-display text-xs font-medium uppercase tracking-caps text-ink-soft no-underline hover:bg-sand'
const activeClass = '!bg-ink !text-cream font-semibold'
</script>

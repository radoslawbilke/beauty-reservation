<template>
  <div class="flex min-h-screen flex-wrap bg-[#F9F8F7]">
    <nav
      aria-label="Menu główne"
      class="box-border flex max-w-full flex-[1_1_220px] flex-col gap-8 border-r border-[#E8E4E0] bg-white px-6 py-8 lg:max-w-[260px]"
    >
      <RouterLink
        to="/calendar"
        class="font-display text-base leading-snug font-light tracking-[3px] text-[#222325] uppercase no-underline"
      >
        Beauty<br />Reservation
      </RouterLink>

      <div class="flex flex-col gap-1">
        <RouterLink to="/calendar" :class="linkClass" :active-class="activeClass"
          >Kalendarz</RouterLink
        >
        <RouterLink to="/clients" :class="linkClass" :active-class="activeClass"
          >Klienci</RouterLink
        >
      </div>

      <div v-if="isAdmin" class="flex flex-col gap-1">
        <div class="section-title px-4 pb-2 !text-[10px]">Administracja</div>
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

      <div class="mt-auto flex flex-col gap-1 border-t border-[#E8E4E0] pt-6">
        <div class="text-[15px] font-medium text-[#222325]">{{ user?.fullName }}</div>
        <div class="text-[13px] text-[#6B6C70]">{{ isAdmin ? 'Administrator' : 'Pracownik' }}</div>
        <button
          type="button"
          class="mt-2 min-h-11 cursor-pointer self-start text-left text-sm text-[#8A6232] underline hover:text-[#222325]"
          @click="logout"
        >
          Wyloguj
        </button>
      </div>
    </nav>

    <main class="box-border flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-5 py-8 md:px-10">
      <RouterView />
    </main>
  </div>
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
  'block px-4 py-3 font-display text-xs font-medium uppercase tracking-[2px] text-[#36373A] no-underline hover:bg-[#F2F0ED]'
const activeClass = '!bg-[#222325] !text-[#F9F8F7] font-semibold'
</script>

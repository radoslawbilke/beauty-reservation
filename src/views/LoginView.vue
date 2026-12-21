<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { errorMessage } from '@/utils/errors'

const { signIn } = useAuth()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await signIn(email.value, password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/calendar'
    router.replace(redirect)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen flex-wrap bg-[#F9F8F7] text-[#36373A]">
    <div
      class="box-border flex flex-[1_1_420px] flex-col justify-between gap-12 bg-[#222325] p-10 text-[#F9F8F7] md:p-16"
    >
      <div class="font-display text-xs font-medium tracking-[3px] text-[#DDB687] uppercase">
        Panel gabinetu
      </div>
      <div class="flex flex-col gap-6">
        <div class="h-px w-16 bg-[#C59356]"></div>
        <h1 class="!m-0 !text-[44px] !leading-[1.15] !font-light !tracking-[6px] !text-[#F9F8F7]">
          Beauty<br />Reservation
        </h1>
        <p class="m-0 max-w-[360px] text-[17px] leading-[1.7] text-[#D9D5CF]">
          Kalendarz wizyt, karty klientów i ustawienia gabinetu w jednym miejscu.
        </p>
      </div>
      <div class="text-[13px] text-[#A9AAAE]">Dane w wersji demo są fikcyjne.</div>
    </div>

    <div class="box-border flex flex-[1_1_480px] items-center justify-center px-8 py-16">
      <form class="flex w-full max-w-[400px] flex-col gap-6" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-2">
          <h2 class="!m-0 !text-2xl !font-medium !tracking-[4px]">Zaloguj się</h2>
          <p class="m-0 text-base text-[#6B6C70]">Dostęp tylko dla pracowników gabinetu.</p>
        </div>

        <div class="flex flex-col gap-2">
          <label class="lbl" for="email">E-mail</label>
          <input
            id="email"
            v-model="email"
            class="fld"
            type="email"
            autocomplete="username"
            required
          />
        </div>
        <div class="flex flex-col gap-2">
          <label class="lbl" for="password">Hasło</label>
          <input
            id="password"
            v-model="password"
            class="fld"
            type="password"
            autocomplete="current-password"
            required
          />
        </div>

        <div v-if="error" role="alert" class="alert-error">{{ error }}</div>

        <button
          type="submit"
          class="btn btn-primary min-h-[52px] tracking-[3px]"
          :disabled="loading"
        >
          {{ loading ? 'Logowanie…' : 'Zaloguj' }}
        </button>
        <p class="m-0 text-sm text-[#6B6C70]">Nie masz konta? Konta zakłada administrator.</p>
        <p class="m-0 border-t border-[#E8E4E0] pt-4 text-sm text-[#6B6C70]">
          Demo: <strong>admin@demo.local</strong> lub <strong>pracownik@demo.local</strong>, hasło
          <strong>demo1234</strong>.
        </p>
      </form>
    </div>
  </div>
</template>

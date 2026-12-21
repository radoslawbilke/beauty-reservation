<template>
  <div class="flex min-h-screen flex-wrap bg-cream text-ink-soft">
    <div
      class="box-border flex split-half flex-col justify-between gap-12 bg-ink p-10 text-cream md:p-16"
    >
      <div class="font-display text-xs font-medium tracking-title text-gold-soft uppercase">
        Panel gabinetu
      </div>
      <div class="flex flex-col gap-6">
        <div class="h-px w-16 bg-gold-500"></div>
        <h1 class="!m-0 !text-hero !leading-hero !font-light !tracking-hero !text-cream">
          Beauty<br />Reservation
        </h1>
        <p class="m-0 max-w-90 text-lead leading-airy text-mist">
          Kalendarz wizyt, karty klientów i ustawienia gabinetu w jednym miejscu.
        </p>
      </div>
      <div class="text-note text-subtle">Dane w wersji demo są fikcyjne.</div>
    </div>

    <div class="box-border flex split-half items-center justify-center px-8 py-16">
      <form class="flex w-full max-w-100 flex-col gap-6" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-2">
          <h2 class="!m-0 !text-2xl !font-medium !tracking-display">Zaloguj się</h2>
          <p class="m-0 text-base text-muted">Dostęp tylko dla pracowników gabinetu.</p>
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

        <button type="submit" class="btn btn-primary min-h-13 tracking-title" :disabled="loading">
          {{ loading ? 'Logowanie…' : 'Zaloguj' }}
        </button>
        <p class="m-0 text-sm text-muted">Nie masz konta? Konta zakłada administrator.</p>
        <p class="m-0 border-t border-line pt-4 text-sm text-muted">
          Demo: <strong>admin@demo.local</strong> lub <strong>pracownik@demo.local</strong>, hasło
          <strong>demo1234</strong>.
        </p>
      </form>
    </div>
  </div>
</template>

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

/**
 * Dokąd wrócić po zalogowaniu. Tylko ścieżki wewnątrz aplikacji („/clients/…”), żeby link
 * typu /login?redirect=https://… albo //obca-strona nie wyprowadził użytkownika poza aplikację.
 */
function safeRedirect(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//'))
    return '/calendar'
  if (value.includes('\\') || /^\/[^/]*:/.test(value)) return '/calendar'
  return value
}

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await signIn(email.value, password.value)
    router.replace(safeRedirect(route.query.redirect))
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
</script>

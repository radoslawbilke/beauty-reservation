<template>
  <UApp :locale="pl">
    <RouterView />
  </UApp>
</template>

<script setup lang="ts">
import { onErrorCaptured } from 'vue'
import { useRouter } from 'vue-router'
import { pl } from '@nuxt/ui/locale'
import * as api from '@/api'
import { useAuth } from '@/composables/useAuth'
import { ApiError, errorMessage } from '@/utils/errors'

const toast = useToast()
const router = useRouter()
const { user, refresh, signOut } = useAuth()

// Wylogowanie w innej karcie albo wygaśnięcie sesji: wracamy do logowania.
api.onSignedOut(() => {
  if (!user.value) return
  user.value = null
  router.push({ name: 'login' })
})

// Błędy, których ekran sam nie obsłużył (np. przy wczytywaniu danych), kończą się komunikatem,
// a nie pustym ekranem.
onErrorCaptured((e) => {
  if (e instanceof ApiError && e.code === 'forbidden') {
    void handleForbidden()
  } else {
    console.error(e)
    toast.add({ title: errorMessage(e), color: 'error' })
  }
  return false
})

/** Brak uprawnień: sesja wygasła, konto wyłączono albo zmieniła się rola. */
async function handleForbidden() {
  if (!user.value) return
  const current = await refresh()
  if (!current) {
    await signOut()
    toast.add({
      title: 'Sesja wygasła',
      description: 'Zaloguj się ponownie. Jeśli to się powtarza, skontaktuj się z administratorem.',
      color: 'error',
    })
    router.push({ name: 'login' })
    return
  }
  toast.add({ title: errorMessage(new ApiError('forbidden')), color: 'error' })
  router.push({ name: 'calendar' })
}
</script>

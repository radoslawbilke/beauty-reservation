import { computed, ref } from 'vue'
import type { Profile } from '@/types/domain'
import * as api from '@/api'

const user = ref<Profile | null>(null)
let loaded = false

export function useAuth() {
  async function load() {
    if (!loaded) {
      user.value = await api.getSessionUser()
      loaded = true
    }
    return user.value
  }

  async function signIn(email: string, password: string) {
    user.value = await api.signIn(email, password)
    loaded = true
  }

  /** Ponownie pobiera zalogowanego użytkownika, np. gdy w międzyczasie zmieniła się jego rola. */
  async function refresh() {
    user.value = await api.getSessionUser()
    loaded = true
    return user.value
  }

  async function signOut() {
    await api.signOut()
    user.value = null
  }

  return {
    user,
    isAdmin: computed(() => user.value?.role === 'admin'),
    load,
    refresh,
    signIn,
    signOut,
  }
}

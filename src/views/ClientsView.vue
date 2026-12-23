<template>
  <header class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-col gap-1.5">
      <h1 class="page-title">Klienci</h1>
      <div class="text-base text-muted">
        {{ loadState === 'ready' ? `${clients.length} kart klientów` : 'Karty klientów' }}
      </div>
    </div>
    <button type="button" class="btn btn-primary" @click="dialog = true">+ Nowy klient</button>
  </header>

  <div class="flex max-w-130 flex-col gap-2">
    <label class="lbl" for="q">Szukaj</label>
    <input
      id="q"
      v-model="query"
      type="search"
      class="fld"
      placeholder="Imię, nazwisko, telefon lub e-mail"
    />
  </div>

  <div class="overflow-x-auto">
    <table class="tbl min-w-205">
      <thead>
        <tr>
          <th scope="col">Klient</th>
          <th scope="col">Telefon</th>
          <th scope="col">E-mail</th>
          <th scope="col">Ostatnia wizyta</th>
          <th scope="col">Następna wizyta</th>
          <th scope="col">Wywiad</th>
        </tr>
      </thead>
      <tbody>
        <TableLoader v-if="loadState !== 'ready'" :columns="6" :failed="loadState === 'failed'" />
        <tr v-for="c in visible" :key="c.id">
          <th scope="row">
            <RouterLink
              :to="{ name: 'client', params: { id: c.id } }"
              class="font-medium text-ink underline decoration-gold-500 underline-offset-4 hover:text-gold-700"
            >
              {{ c.firstName }} {{ c.lastName }}
            </RouterLink>
          </th>
          <td>{{ c.phone || '—' }}</td>
          <td>{{ c.email || '—' }}</td>
          <td>{{ c.lastVisit ? formatDate(c.lastVisit) : '—' }}</td>
          <td>{{ c.nextVisit ? formatDate(c.nextVisit) : '—' }}</td>
          <td>
            <span class="badge" :class="c.hasQuestionnaire ? 'badge-ok' : 'badge-gold'">
              {{ c.hasQuestionnaire ? 'Wypełniony' : 'Brak' }}
            </span>
          </td>
        </tr>
        <tr v-if="loadState === 'ready' && !visible.length">
          <td colspan="6" class="!py-10 text-center text-muted">
            {{
              query
                ? 'Brak klientów pasujących do wyszukiwania.'
                : 'Nie ma jeszcze żadnych klientów.'
            }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div
    v-if="loadState === 'ready'"
    class="flex items-center justify-between gap-4 text-sm text-muted"
  >
    <span>{{ rangeLabel }}</span>
    <div class="flex gap-2">
      <button
        type="button"
        class="btn btn-outline btn-sm w-11 !px-0 text-lg"
        aria-label="Poprzednia strona"
        :disabled="page === 0"
        @click="page--"
      >
        ‹
      </button>
      <button
        type="button"
        class="btn btn-outline btn-sm w-11 !px-0 text-lg"
        aria-label="Następna strona"
        :disabled="page >= pages - 1"
        @click="page++"
      >
        ›
      </button>
    </div>
  </div>

  <ClientFormDialog v-model:open="dialog" @saved="onCreated" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import * as api from '@/api'
import type { ClientListItem } from '@/api'
import type { Client } from '@/types/domain'
import ClientFormDialog from '@/components/ClientFormDialog.vue'
import TableLoader from '@/components/TableLoader.vue'
import { formatDate } from '@/utils/dates'

const PAGE_SIZE = 10
const router = useRouter()

const clients = ref<ClientListItem[]>([])
const loadState = ref<'loading' | 'ready' | 'failed'>('loading')
const query = ref('')
const page = ref(0)
const dialog = ref(false)

onMounted(async () => {
  try {
    clients.value = await api.listClients()
    loadState.value = 'ready'
  } catch (e) {
    loadState.value = 'failed'
    throw e // toast pokazuje App.vue
  }
})

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s/g, '')

const filtered = computed(() => {
  const q = norm(query.value)
  if (!q) return clients.value
  return clients.value.filter((c) =>
    norm(`${c.firstName}${c.lastName}${c.lastName}${c.firstName}${c.phone}${c.email}`).includes(q),
  )
})
watch(query, () => (page.value = 0))

const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const visible = computed(() =>
  filtered.value.slice(page.value * PAGE_SIZE, (page.value + 1) * PAGE_SIZE),
)
const rangeLabel = computed(() => {
  if (!filtered.value.length) return '0 z 0'
  const from = page.value * PAGE_SIZE + 1
  const to = Math.min(filtered.value.length, from + PAGE_SIZE - 1)
  return `${from}–${to} z ${filtered.value.length}`
})

function onCreated(c: Client) {
  router.push({ name: 'client', params: { id: c.id } })
}
</script>

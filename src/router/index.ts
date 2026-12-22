import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import AppLayout from '@/layouts/AppLayout.vue'

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    requiresAdmin?: boolean
    title?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true, title: 'Logowanie' },
    },
    {
      path: '/',
      component: AppLayout,
      children: [
        { path: '', redirect: { name: 'calendar' } },
        {
          path: 'calendar',
          name: 'calendar',
          component: () => import('@/views/CalendarView.vue'),
          meta: { title: 'Kalendarz' },
        },
        {
          path: 'clients',
          name: 'clients',
          component: () => import('@/views/ClientsView.vue'),
          meta: { title: 'Klienci' },
        },
        {
          path: 'clients/:id',
          name: 'client',
          component: () => import('@/views/ClientCardView.vue'),
          props: true,
          meta: { title: 'Karta klienta' },
        },
        {
          path: 'admin/services',
          name: 'services',
          component: () => import('@/views/admin/ServicesView.vue'),
          meta: { requiresAdmin: true, title: 'Usługi' },
        },
        {
          path: 'admin/hours',
          name: 'hours',
          component: () => import('@/views/admin/HoursView.vue'),
          meta: { requiresAdmin: true, title: 'Godziny pracy' },
        },
        {
          path: 'admin/users',
          name: 'users',
          component: () => import('@/views/admin/UsersView.vue'),
          meta: { requiresAdmin: true, title: 'Konta' },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: { name: 'calendar' } },
  ],
})

// Guardy to tylko wygoda UX: dostępu do danych pilnuje RLS w bazie.
router.beforeEach(async (to) => {
  const { load, isAdmin } = useAuth()
  const user = await load()
  if (to.meta.public) return user ? { name: 'calendar' } : true
  if (!user) {
    // kalendarz i tak otwiera się po zalogowaniu, więc nie zapisujemy go w adresie
    return { name: 'login', query: to.name === 'calendar' ? {} : { redirect: to.fullPath } }
  }
  if (to.meta.requiresAdmin && !isAdmin.value) return { name: 'calendar' }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Beauty Reservation` : 'Beauty Reservation'
})

export default router

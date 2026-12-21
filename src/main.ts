import './assets/css/main.css'

import { createApp } from 'vue'
import ui from '@nuxt/ui/vue-plugin'
import App from './App.vue'
import router from './router'
import { vPicker } from './directives/picker'

const app = createApp(App)

app.use(router)
app.use(ui)
app.directive('picker', vPicker)

app.mount('#app')

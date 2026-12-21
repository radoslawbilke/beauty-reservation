import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    ui({
      colorMode: false, // tylko jasny motyw (styl gabinetu)
      ui: {
        colors: { primary: 'gold', neutral: 'stone' },
        button: {
          slots: { base: 'min-h-11 font-display font-semibold uppercase tracking-[0.15em]' },
          defaultVariants: { color: 'neutral' },
        },
        // cele dotyku ≥ 44 px (tablet w recepcji)
        input: { slots: { base: 'min-h-11' } },
        select: { slots: { base: 'min-h-11' } },
        selectMenu: { slots: { base: 'min-h-11' } },
        inputMenu: { slots: { base: 'min-h-11' } },
      },
    }),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})

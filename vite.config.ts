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
        // Nuxt UI łączy klasy przez tailwind-merge. Bez tego nasze rozmiary tekstu
        // (text-title, text-tag…) zostałyby uznane za kolory i usunięte przy text-ink.
        // Lista musi odpowiadać --text-*, --tracking-* i --leading-* z main.css.
        tv: {
          twMergeConfig: {
            extend: {
              theme: {
                text: ['micro', 'tag', 'caption', 'note', 'body', 'lead', 'title', 'stat', 'hero'],
                tracking: ['caps', 'title', 'display', 'hero', 'button'],
                leading: ['hero', 'airy'],
              },
            },
          },
        },
        button: {
          slots: { base: 'min-h-11 font-display font-semibold uppercase tracking-button' },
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

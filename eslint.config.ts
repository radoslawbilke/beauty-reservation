import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginOxlint from 'eslint-plugin-oxlint'
import skipFormatting from 'eslint-config-prettier/flat'

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}'],
  },

  globalIgnores(['auto-imports.d.ts', 'components.d.ts', '**/dist/**', '**/dist-ssr/**', '**/coverage/**', 'supabase/functions/**']),

  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  {
    name: 'app/vue-conventions',
    files: ['**/*.vue'],
    rules: {
      // konwencja projektu: najpierw template, potem script, na końcu style
      'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
    },
  },

  ...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),

  skipFormatting,
)

import type { Directive } from 'vue'

/**
 * v-picker: kliknięcie w dowolne miejsce pola daty lub godziny otwiera systemowy kalendarz
 * albo wybór godziny, a nie tylko kliknięcie w ikonę. Wpisywanie z klawiatury działa dalej.
 */
function open(e: MouseEvent) {
  const input = e.currentTarget as HTMLInputElement
  if (input.disabled || input.readOnly) return
  try {
    input.showPicker()
  } catch {
    // starsze przeglądarki nie mają showPicker(): zostaje domyślne zachowanie z ikoną
  }
}

export const vPicker: Directive<HTMLInputElement> = {
  mounted: (el) => el.addEventListener('click', open),
  beforeUnmount: (el) => el.removeEventListener('click', open),
}

// rejestracja globalna w main.ts; to mówi TypeScriptowi (vue-tsc), że v-picker istnieje
declare module 'vue' {
  interface GlobalDirectives {
    vPicker: typeof vPicker
  }
}

// Wspólny wygląd okien modalnych (UModal), żeby wszystkie okna wyglądały jak okno wizyty z makiety.

export const modalClose = { color: 'neutral', variant: 'ghost' } as const

export function modalUi(maxWidth = 'max-w-140', overrides: Record<string, string> = {}) {
  return {
    content: `${maxWidth} rounded-none bg-cream`,
    header: 'relative px-8 py-6 border-b border-line',
    wrapper: 'flex flex-col-reverse gap-1 pr-14',
    title: 'm-0 text-title font-medium tracking-title text-ink',
    description: 'm-0 font-display text-tag font-semibold tracking-caps uppercase text-gold-700',
    close:
      'top-1/2 -translate-y-1/2 end-8 size-11 justify-center rounded-none ring-1 ring-line-strong',
    body: 'px-8 py-7 sm:px-8 sm:py-7',
    footer: 'px-8 py-5 border-t border-line bg-white',
    ...overrides,
  }
}

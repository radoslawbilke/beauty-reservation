// Wspólny wygląd okien modalnych (UModal), żeby wszystkie okna wyglądały jak okno wizyty z makiety.

export const modalClose = { color: 'neutral', variant: 'ghost' } as const

export function modalUi(maxWidth = 'max-w-[560px]', overrides: Record<string, string> = {}) {
  return {
    content: `${maxWidth} rounded-none bg-[#F9F8F7]`,
    header: 'relative px-8 py-6 border-b border-[#E8E4E0]',
    wrapper: 'flex flex-col-reverse gap-1 pr-14',
    title: 'm-0 text-[22px] font-medium tracking-[3px] text-[#222325]',
    description:
      'm-0 font-display text-[10px] font-semibold tracking-[2px] uppercase text-[#8A6232]',
    close:
      'top-1/2 -translate-y-1/2 end-8 size-11 justify-center rounded-none ring-1 ring-[#D6D1CA]',
    body: 'px-8 py-7 sm:px-8 sm:py-7',
    footer: 'px-8 py-5 border-t border-[#E8E4E0] bg-white',
    ...overrides,
  }
}

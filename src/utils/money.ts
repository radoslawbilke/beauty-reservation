const fmt = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' })
export const formatPrice = (value: number) => fmt.format(value)

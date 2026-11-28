export const MAX_BOOK_PRICE = 10_000_000;
export const MAX_DELIVERY_PRICE = 10_000_000;

export function decimalKopecks(value: string) {
  if (!/^\d{1,6}(?:[.,]\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.replace(',', '.').split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function paymentAmount(kopecks: number) {
  return (kopecks / 100).toFixed(2);
}

const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
});

export const formatRubles = (kopecks: number) => rubles.format(kopecks / 100);

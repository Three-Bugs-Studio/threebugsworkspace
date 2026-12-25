/** Paddle counts in the smallest unit: 1050 is $10.50, but ¥1050 is 1050 yen. */
export function formatAmount(amount: number, currency: string, locale?: string) {
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency });
  return format.format(amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
}

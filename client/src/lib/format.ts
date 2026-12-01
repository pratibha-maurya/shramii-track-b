const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const wholeRupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/** Amounts are stored in paise. 24950 → "₹249.50". */
export const formatAmount = (paise: number) => rupees.format(paise / 100);

/** For prices that are whole rupees on menus: 29900 → "₹299". */
export const formatPrice = (paise: number) => (paise % 100 === 0 ? wholeRupees : rupees).format(paise / 100);

/** '19:00' → '7 pm', '00:30' → '12:30 am'. */
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'am' : 'pm';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

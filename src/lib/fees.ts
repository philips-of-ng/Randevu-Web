/**
 * The platform fee is added on top of the ticket price: the buyer pays ticket price + fee and
 * the organizer keeps the full ticket price. The API sets the percent (PLATFORM_FEE_PERCENT,
 * read through GET /config/public) and is the source of truth for every amount charged; these
 * helpers only preview it, using the same rounding (one fee per order, nearest cent).
 */
export const DEFAULT_PLATFORM_FEE_PERCENT = 12;

const toCents = (amount: number) => Math.round((Number(amount) || 0) * 100);

/** Platform fee for a ticket subtotal, in dollars, rounded to the nearest cent. */
export function platformFeeFor(subtotal: number, percent: number): number {
  const basisPoints = Math.round((Number(percent) || 0) * 100);
  if (basisPoints <= 0) return 0;
  return Math.round((toCents(subtotal) * basisPoints) / 10_000) / 100;
}

/** "12" or "12.5", for labels like "12% fee". */
export function formatPercent(percent: number): string {
  return Number((Number(percent) || 0).toFixed(2)).toString();
}

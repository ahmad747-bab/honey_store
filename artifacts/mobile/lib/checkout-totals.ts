import { parseSypMinorUnits, sypMinorUnitsToAmount } from '@workspace/api-client-react';
import type { CartResult } from '@workspace/api-client-react';

export type CheckoutTotals = {
  /** Products at their price before offers. */
  before: string;
  /** What the store's offers take off; null when there are none. */
  offers: string | null;
  /** The honeycomb reward or any other discount on the whole order. */
  discount: string | null;
  /** Offers and discount together. */
  saved: string | null;
  /** Without the delivery fee. */
  total: string;
};

const positive = (minor: bigint) => (minor > 0n ? sypMinorUnitsToAmount(minor) : null);

/** The lines of the receipt, or null while a price is missing. */
export function checkoutTotals(cart: Pick<CartResult, 'items' | 'discountSyp'>): CheckoutTotals | null {
  let before = 0n;
  let subtotal = 0n;
  for (const item of cart.items) {
    const line = item.lineTotalSyp === null ? null : parseSypMinorUnits(item.lineTotalSyp);
    if (line === null) return null;
    const original = item.originalPriceSyp ? parseSypMinorUnits(item.originalPriceSyp) : null;
    const lineBefore = original === null ? line : original * BigInt(item.quantity);
    subtotal += line;
    before += lineBefore > line ? lineBefore : line;
  }
  const discount = (cart.discountSyp ? parseSypMinorUnits(cart.discountSyp) : null) ?? 0n;
  const total = subtotal > discount ? subtotal - discount : 0n;
  return {
    before: sypMinorUnitsToAmount(before),
    offers: positive(before - subtotal),
    discount: positive(discount),
    saved: positive(before - total),
    total: sypMinorUnitsToAmount(total),
  };
}

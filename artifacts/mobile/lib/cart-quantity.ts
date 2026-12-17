import {
  parseSypMinorUnits,
  sypMinorUnitsToAmount,
} from '@workspace/api-client-react';
import type { CartEntry, CartResult } from '@workspace/api-client-react';

type CartQuantityPreview = Pick<
  CartEntry,
  'availability' | 'issueCodes' | 'priceChanged'
>;

export function createCartActionGate() {
  const pending = new Set<string>();
  return {
    begin(productId: string) {
      if (pending.has(productId)) return false;
      pending.add(productId);
      return true;
    },
    finish(productId: string) {
      pending.delete(productId);
    },
    snapshot() {
      return [...pending];
    },
  };
}

export function createSerialQueue() {
  let tail = Promise.resolve();
  return {
    async run<T>(operation: () => Promise<T>): Promise<T> {
      const previous = tail;
      let release = () => {};
      const next = new Promise<void>((resolve) => {
        release = resolve;
      });
      tail = previous.then(() => next);
      await previous;
      try {
        return await operation();
      } finally {
        release();
      }
    },
  };
}

export function nextCartQuantity(current: number, change: number): number {
  return Math.max(1, current + change);
}

export function cartQuantityBlocker(
  entry: CartQuantityPreview | undefined,
  previousQuantity: number,
  nextQuantity: number,
  acceptPriceChange = false,
): string | null {
  if (!Number.isSafeInteger(nextQuantity) || nextQuantity < 1) {
    return 'INVALID_QUANTITY';
  }
  if (nextQuantity <= previousQuantity) return null;
  if (!entry) return 'PRODUCT_UNAVAILABLE';

  for (const code of [
    'PRODUCT_UNAVAILABLE',
    'OUT_OF_STOCK',
    'INSUFFICIENT_STOCK',
  ]) {
    if (entry.issueCodes.includes(code as CartEntry['issueCodes'][number])) {
      return code;
    }
  }
  if (
    entry.issueCodes.includes('STOCK_UNKNOWN') &&
    nextQuantity > Math.max(previousQuantity, 1)
  ) {
    return 'STOCK_UNKNOWN';
  }
  if (
    previousQuantity > 0 &&
    entry.issueCodes.includes('PRICE_UNVERIFIED')
  ) {
    return 'PRICE_UNVERIFIED';
  }
  if (previousQuantity > 0 && entry.issueCodes.includes('PRICE_UNAVAILABLE')) {
    return 'PRICE_UNAVAILABLE';
  }
  if (entry.availability === 'unavailable') return 'PRODUCT_UNAVAILABLE';
  if (previousQuantity > 0 && entry.priceChanged && !acceptPriceChange) {
    return 'PRICE_CHANGED';
  }
  return null;
}

export function recalculateGuestCart(
  cart: CartResult,
  productId: string,
  quantity: number | null,
): CartResult {
  const items = cart.items.flatMap((entry) => {
    if (entry.productId !== productId) return [entry];
    if (quantity === null) return [];
    const unitMinor =
      entry.unitPriceSyp === null
        ? null
        : parseSypMinorUnits(entry.unitPriceSyp);
    return [
      {
        ...entry,
        quantity,
        lineTotalSyp:
          unitMinor === null
            ? null
            : sypMinorUnitsToAmount(unitMinor * BigInt(quantity)),
      },
    ];
  });
  return recalculateCartResult(cart, items);
}

export function replaceCartEntry(
  cart: CartResult,
  replacement: CartEntry,
): CartResult {
  const found = cart.items.some(
    (entry) => entry.productId === replacement.productId,
  );
  const items = found
    ? cart.items.map((entry) =>
        entry.productId === replacement.productId ? replacement : entry,
      )
    : [...cart.items, replacement];
  return recalculateCartResult(cart, items);
}

export function removeCartEntry(
  cart: CartResult,
  productId: string,
): CartResult {
  return recalculateCartResult(
    cart,
    cart.items.filter((entry) => entry.productId !== productId),
  );
}

export function recalculateCartResult(
  cart: CartResult,
  items: CartEntry[],
): CartResult {
  const itemCount = items.reduce((sum, entry) => sum + entry.quantity, 0);
  const subtotalMinor = items.reduce<bigint | null>((sum, entry) => {
    if (sum === null || entry.lineTotalSyp === null) return null;
    const lineMinor = parseSypMinorUnits(entry.lineTotalSyp);
    return lineMinor === null ? null : sum + lineMinor;
  }, 0n);

  return {
    ...cart,
    items,
    itemCount,
    subtotalSyp:
      items.length === 0 || subtotalMinor === null
        ? null
        : sypMinorUnitsToAmount(subtotalMinor),
    totalSyp: null,
  };
}

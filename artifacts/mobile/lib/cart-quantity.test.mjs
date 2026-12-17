import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cartQuantityBlocker,
  createCartActionGate,
  createSerialQueue,
  nextCartQuantity,
  replaceCartEntry,
  removeCartEntry,
  recalculateGuestCart,
} from './cart-quantity.ts';

function preview(overrides = {}) {
  return {
    availability: 'available',
    issueCodes: [],
    priceChanged: false,
    ...overrides,
  };
}

test('quantity controls never decrement below one', () => {
  assert.equal(nextCartQuantity(1, -1), 1);
  assert.equal(nextCartQuantity(2, -1), 1);
  assert.equal(nextCartQuantity(1, 1), 2);
});

test('cart action gate rejects duplicate work for one product and permits others', () => {
  const gate = createCartActionGate();
  assert.equal(gate.begin('honey-1'), true);
  assert.equal(gate.begin('honey-1'), false);
  assert.equal(gate.begin('honey-2'), true);
  assert.deepEqual(gate.snapshot(), ['honey-1', 'honey-2']);
  gate.finish('honey-1');
  assert.equal(gate.begin('honey-1'), true);
});

test('guest cart operations are serialized and the queue recovers after failure', async () => {
  const queue = createSerialQueue();
  const events = [];
  await Promise.all([
    queue.run(async () => {
      events.push('first-start');
      await new Promise((resolve) => setTimeout(resolve, 10));
      events.push('first-end');
    }),
    queue.run(async () => {
      events.push('second-start');
      events.push('second-end');
    }),
  ]);
  assert.deepEqual(events, [
    'first-start',
    'first-end',
    'second-start',
    'second-end',
  ]);
  await assert.rejects(queue.run(async () => {
    throw new Error('test failure');
  }));
  assert.equal(await queue.run(async () => 'queue-ready'), 'queue-ready');
});

test('stock and availability blockers reject an increase but allow reduction', () => {
  for (const code of ['OUT_OF_STOCK', 'INSUFFICIENT_STOCK', 'PRODUCT_UNAVAILABLE']) {
    const item = preview({ availability: 'unavailable', issueCodes: [code] });
    assert.equal(cartQuantityBlocker(item, 1, 2), code);
    assert.equal(cartQuantityBlocker(item, 2, 1), null);
  }
});

test('unknown stock allows one item but blocks an increase', () => {
  const item = preview({ issueCodes: ['STOCK_UNKNOWN'] });
  assert.equal(cartQuantityBlocker(item, 0, 1), null);
  assert.equal(cartQuantityBlocker(item, 0, 2), 'STOCK_UNKNOWN');
  assert.equal(cartQuantityBlocker(item, 1, 2), 'STOCK_UNKNOWN');
});

test('a changed price requires acceptance before increasing an existing line', () => {
  const item = preview({ priceChanged: true });
  assert.equal(cartQuantityBlocker(item, 1, 2), 'PRICE_CHANGED');
  assert.equal(cartQuantityBlocker(item, 1, 2, true), null);
  assert.equal(cartQuantityBlocker(item, 2, 1), null);
});

test('an existing line with unverified or missing price cannot be increased', () => {
  assert.equal(
    cartQuantityBlocker(preview({ issueCodes: ['PRICE_UNVERIFIED'] }), 1, 2),
    'PRICE_UNVERIFIED',
  );
  assert.equal(
    cartQuantityBlocker(preview({ issueCodes: ['PRICE_UNAVAILABLE'] }), 1, 2),
    'PRICE_UNAVAILABLE',
  );
});

test('guest quantity changes recalculate line totals, subtotal, and item count', () => {
  const cart = {
    items: [
      {
        productId: 'honey-1',
        quantity: 1,
        unitPriceSyp: '12.50',
        lineTotalSyp: '12.50',
      },
      {
        productId: 'honey-2',
        quantity: 2,
        unitPriceSyp: '3.00',
        lineTotalSyp: '6.00',
      },
    ],
    itemCount: 3,
    subtotalSyp: '18.50',
    totalSyp: null,
  };

  const changed = recalculateGuestCart(cart, 'honey-1', 3);
  assert.equal(changed.items[0].lineTotalSyp, '37.50');
  assert.equal(changed.itemCount, 5);
  assert.equal(changed.subtotalSyp, '43.50');

  const removed = recalculateGuestCart(changed, 'honey-1', null);
  assert.equal(removed.items.length, 1);
  assert.equal(removed.itemCount, 2);
  assert.equal(removed.subtotalSyp, '6.00');

  const replaced = replaceCartEntry(cart, {
    ...cart.items[0],
    quantity: 2,
    lineTotalSyp: '25.00',
  });
  assert.equal(replaced.itemCount, 4);
  assert.equal(replaced.subtotalSyp, '31.00');
  const deleted = removeCartEntry(replaced, 'honey-1');
  assert.equal(deleted.itemCount, 2);
  assert.equal(deleted.subtotalSyp, '6.00');
});

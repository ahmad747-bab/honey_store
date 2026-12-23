import assert from 'node:assert/strict';
import test from 'node:test';
import { checkoutTotals } from './checkout-totals.ts';

const item = (quantity, lineTotalSyp, originalPriceSyp = null) => ({ quantity, lineTotalSyp, originalPriceSyp });

test('adds the offers and the hive reward into what the customer saved', () => {
  assert.deepEqual(
    checkoutTotals({ items: [item(1, '3200.00', '4000.00'), item(2, '5300.00')], discountSyp: '1275.00' }),
    { before: '9300.00', offers: '800.00', discount: '1275.00', saved: '2075.00', total: '7225.00' },
  );
});

test('shows no saving lines when nothing is discounted', () => {
  assert.deepEqual(checkoutTotals({ items: [item(3, '4500.00')], discountSyp: '0.00' }), {
    before: '4500.00', offers: null, discount: null, saved: null, total: '4500.00',
  });
});

test('ignores an original price that is lower than the current one', () => {
  assert.equal(checkoutTotals({ items: [item(1, '900.00', '800.00')], discountSyp: null }).before, '900.00');
});

test('gives no totals while a price is missing', () => {
  assert.equal(checkoutTotals({ items: [item(1, null)], discountSyp: null }), null);
});

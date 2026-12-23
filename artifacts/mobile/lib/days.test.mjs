import assert from 'node:assert/strict';
import test from 'node:test';
import { daysText, ordersText, spoonsText } from './days.ts';

test('counts days, orders and spoons the way Arabic does', () => {
  assert.deepEqual([1, 2, 3, 10, 11, 25].map((n) => daysText(n, 'ar')), ['يوم واحد', 'يومين', '3 أيام', '10 أيام', '11 يوم', '25 يوم']);
  assert.deepEqual([1, 2, 5].map((n) => ordersText(n, 'ar')), ['طلب واحد', 'طلبين', '5 طلبات']);
  assert.deepEqual([1, 2, 4, 12].map((n) => spoonsText(n, 'ar')), ['ملعقة باليوم', 'ملعقتين باليوم', '4 ملاعق باليوم', '12 ملعقة باليوم']);
});

test('counts them in English', () => {
  assert.deepEqual([1, 2].map((n) => daysText(n, 'en')), ['1 day', '2 days']);
  assert.deepEqual([1, 3].map((n) => ordersText(n, 'en')), ['1 more order', '3 more orders']);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cartActionMessage,
  cartAddedMessage,
  isCartActionInProgress,
} from './cart-errors.ts';

test('cart messages map known API error codes in Arabic and English', () => {
  assert.equal(
    cartActionMessage({ code: 'INSUFFICIENT_STOCK' }, 'ar'),
    'الكمية المطلوبة تتجاوز المخزون المتاح.',
  );
  assert.equal(
    cartActionMessage({ data: { code: 'PRICE_CHANGED' } }, 'en'),
    'The price changed. Review the current price before continuing.',
  );
});

test('cart messages do not expose raw network or server errors', () => {
  assert.equal(
    cartActionMessage(new TypeError('Failed to fetch'), 'ar'),
    'تعذر تحديث السلة. تحقق من الاتصال والتوفر وحاول مرة أخرى.',
  );
  assert.equal(
    cartActionMessage({ data: { code: 'INTERNAL_ERROR', message: 'SQLSTATE secret detail' } }, 'en'),
    'The cart could not be updated. Check connection and availability, then retry.',
  );
});

test('the shared add-to-cart confirmation is localized and pending attempts are suppressible', () => {
  assert.equal(cartAddedMessage('ar'), 'تمت إضافة المنتج إلى السلة.');
  assert.equal(cartAddedMessage('en'), 'The product was added to your cart.');
  assert.equal(
    isCartActionInProgress({ code: 'CART_ACTION_IN_PROGRESS' }),
    true,
  );
  assert.equal(isCartActionInProgress({ code: 'INSUFFICIENT_STOCK' }), false);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cartActionMessage,
  cartAddSuccessMessage,
  cartFeedbackKind,
  cartItemRemovedMessage,
  isCartActionInProgress,
  logCartActionFailure,
  cartQuantityUpdatedMessage,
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
    'تعذر الاتصال، تحقق من الإنترنت وحاول مجدداً.',
  );
  assert.equal(
    cartActionMessage({ code: 'NETWORK_ERROR' }, 'en'),
    'Could not connect. Check your internet connection and try again.',
  );
  assert.equal(
    cartActionMessage({ data: { code: 'INTERNAL_ERROR', message: 'SQLSTATE secret detail' } }, 'en'),
    'The cart could not be updated. Check connection and availability, then retry.',
  );
});

test('add, quantity, and removal feedback reflect the actual successful action', () => {
  assert.equal(
    cartAddSuccessMessage('added', 'ar'),
    'تمت إضافة المنتج إلى السلة بنجاح.',
  );
  assert.equal(
    cartAddSuccessMessage('increased', 'ar'),
    'المنتج موجود في السلة، تمت زيادة الكمية.',
  );
  assert.equal(
    cartAddSuccessMessage('increased', 'en'),
    'The product was already in your cart; its quantity was increased.',
  );
  assert.equal(cartQuantityUpdatedMessage('ar'), 'تم تحديث كمية المنتج.');
  assert.equal(cartItemRemovedMessage('en'), 'The product was removed from your cart.');
});

test('cart feedback distinguishes warnings, informational states, and errors', () => {
  assert.equal(cartFeedbackKind({ code: 'INSUFFICIENT_STOCK' }), 'warning');
  assert.equal(cartFeedbackKind({ code: 'PRICE_CHANGED' }), 'warning');
  assert.equal(cartFeedbackKind({ code: 'CART_NOT_READY' }), 'info');
  assert.equal(cartFeedbackKind({ code: 'INTERNAL_ERROR' }), 'error');
  assert.equal(cartFeedbackKind(new TypeError('Failed to fetch')), 'error');
});

test('pending attempts are suppressible', () => {
  assert.equal(
    isCartActionInProgress({ code: 'CART_ACTION_IN_PROGRESS' }),
    true,
  );
  assert.equal(isCartActionInProgress({ code: 'INSUFFICIENT_STOCK' }), false);
});

test('expected stock warnings are not logged as runtime errors; unexpected failures are sanitized', () => {
  const originalInfo = console.info;
  const messages = [];
  console.info = (...args) => messages.push(args);
  try {
    logCartActionFailure({ code: 'STOCK_UNKNOWN' }, 'add-product');
    logCartActionFailure(
      { code: 'INTERNAL_ERROR', message: 'private server detail' },
      'add-product',
    );
  } finally {
    console.info = originalInfo;
  }
  assert.equal(messages.length, 1);
  assert.deepEqual(messages[0], [
    '[HoneyFlow cart]',
    { action: 'add-product', errorType: 'object', code: 'INTERNAL_ERROR' },
  ]);
});

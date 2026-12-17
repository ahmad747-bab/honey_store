import assert from 'node:assert/strict';
import test from 'node:test';
import { getAuthErrorMessage } from './authErrorMessage.ts';

test('shows a clear bilingual message for a duplicate email', () => {
  const error = { data: { code: 'EMAIL_ALREADY_REGISTERED' } };
  assert.match(getAuthErrorMessage(error, true, 'fallback'), /مستخدم بالفعل/);
  assert.match(getAuthErrorMessage(error, false, 'fallback'), /already in use/);
});

test('shows a safe connection message without exposing raw fetch errors', () => {
  const error = new TypeError('Failed to fetch');
  const arabic = getAuthErrorMessage(error, true, 'fallback');
  const english = getAuthErrorMessage(error, false, 'fallback');
  assert.equal(arabic, 'تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.');
  assert.equal(english, 'Could not connect to the server. Please try again.');
  assert.equal(arabic.includes('Failed to fetch'), false);
});

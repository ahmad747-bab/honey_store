import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeRegistrationPhone } from './registration-validation.ts';

test('normalizes valid Syrian registration phone formats', () => {
  assert.equal(normalizeRegistrationPhone('09 4412 3456'), '+963944123456');
  assert.equal(normalizeRegistrationPhone('+963944123456'), '+963944123456');
  assert.equal(normalizeRegistrationPhone('963944123456'), '+963944123456');
  assert.equal(normalizeRegistrationPhone('00963944123456'), '+963944123456');
});

test('accepts explicit international formats and rejects malformed Syrian numbers', () => {
  assert.equal(normalizeRegistrationPhone('+971501234567'), '+971501234567');
  assert.equal(normalizeRegistrationPhone('00971501234567'), '+971501234567');
  assert.equal(normalizeRegistrationPhone('091234567'), null);
  assert.equal(normalizeRegistrationPhone('09abcdefgh'), null);
  assert.equal(normalizeRegistrationPhone('+963112345678'), null);
  assert.equal(normalizeRegistrationPhone('0512345678'), null);
});

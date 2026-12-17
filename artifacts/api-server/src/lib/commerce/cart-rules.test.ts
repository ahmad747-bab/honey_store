import assert from "node:assert/strict";
import test from "node:test";
import {
  canIncreaseCartQuantity,
  isCartQuantityIncrease,
} from "./cart-rules";

test("can increase when stock is available even if the cart price changed", () => {
  assert.equal(
    canIncreaseCartQuantity({
      available: true,
      stockQuantity: 4,
      quantity: 1,
      currentPriceAvailable: true,
    }),
    true,
  );
});

test("cannot increase when stock, product, or current price is unavailable", () => {
  assert.equal(
    canIncreaseCartQuantity({
      available: false,
      stockQuantity: 4,
      quantity: 1,
      currentPriceAvailable: true,
    }),
    false,
  );
  assert.equal(
    canIncreaseCartQuantity({
      available: true,
      stockQuantity: 1,
      quantity: 1,
      currentPriceAvailable: true,
    }),
    false,
  );
  assert.equal(
    canIncreaseCartQuantity({
      available: true,
      stockQuantity: 4,
      quantity: 1,
      currentPriceAvailable: false,
    }),
    false,
  );
});

test("only increases require a fresh cartability check", () => {
  assert.equal(isCartQuantityIncrease(3, 4), true);
  assert.equal(isCartQuantityIncrease(3, 3), false);
  assert.equal(isCartQuantityIncrease(3, 1), false);
});

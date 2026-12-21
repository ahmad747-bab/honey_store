import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGuestCartMergeGate,
  runGuestCartMerge,
} from './guest-cart-merge.ts';

test('failed guest cart merge preserves lines and explicit retry can finish', async () => {
  const gate = createGuestCartMergeGate();
  let guestLines = [{ productId: 'honey-1', quantity: 2 }];
  let notice = null;
  let calls = 0;
  const mergeId = 'guest-cart-merge-1';
  const accessToken = 'session-token';

  async function attemptMerge() {
    if (!gate.begin(mergeId, accessToken)) return;
    await runGuestCartMerge(
      async () => {
        calls += 1;
        if (calls === 1) throw new Error('temporary network error');
        return { accepted: true };
      },
      async () => {
        guestLines = [];
        notice = null;
      },
      () => {
        notice = 'GUEST_CART_MERGE_FAILED';
      },
    );
  }

  await attemptMerge();
  assert.equal(notice, 'GUEST_CART_MERGE_FAILED');
  assert.deepEqual(guestLines, [{ productId: 'honey-1', quantity: 2 }]);
  await attemptMerge();
  assert.equal(calls, 1, 'the failed attempt must not loop automatically');

  gate.reset();
  await attemptMerge();
  assert.equal(calls, 2);
  assert.equal(notice, null);
  assert.deepEqual(guestLines, []);
});

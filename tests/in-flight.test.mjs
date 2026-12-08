import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coalesceRead } from '../app/state/in-flight.js';

test('parallel Home, Friends Are Playing and Explore audience reads share one request', async () => {
  const pending = new Map();
  let requests = 0;
  const check = async () => ++requests;
  const key = JSON.stringify(['viewer', 'friend', 'activity']);
  assert.deepEqual(await Promise.all(Array.from({ length: 3 }, () => coalesceRead(pending, key, check))), [1,1,1]);
  assert.equal(requests, 1);
  assert.equal(await coalesceRead(pending, key, check), 2, 'verify changed permissions instead of caching them');
});

test('different viewer keys never share protected results; failure is not cached', async () => {
  const pending = new Map();
  const denied = coalesceRead(pending, 'first', async () => { throw new Error('denied'); });
  const allowed = coalesceRead(pending, 'second', async () => 'allowed');
  await assert.rejects(denied, /denied/);
  assert.equal(await allowed, 'allowed');
  assert.equal(await coalesceRead(pending, 'first', async () => 'changed'), 'changed');
});

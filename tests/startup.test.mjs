import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startupDeadline } from '../app/state/startup.js';

test('startup result preserves early success and error', async () => {
  assert.deepEqual(await startupDeadline(async () => 'Home', 100), { state: 'ready', value: 'Home' });
  const error = new Error('offline');
  assert.deepEqual(await startupDeadline(async () => { throw error; }, 100), { state: 'failed', error });
});

test('startup timeout aborts an unfinished operation and cannot later complete startup', async () => {
  let complete;
  let signal;
  const result = startupDeadline(async scoped => {
    signal = scoped;
    await new Promise(resolve => { complete = resolve; });
    return 'late account';
  }, 10);
  assert.deepEqual(await result, { state: 'timeout' });
  assert.equal(signal.aborted, true);
  complete();
  assert.deepEqual(await result, { state: 'timeout' });
});

test('cancelling an account transition aborts in-flight work and a queued call never runs', async () => {
  const owner = new AbortController();
  let signal;
  const result = startupDeadline(scoped => {
    signal = scoped;
    return new Promise(() => {});
  }, 100, owner.signal);
  await Promise.resolve();
  owner.abort();
  assert.deepEqual(await result, { state: 'cancelled' });
  assert.equal(signal.aborted, true);
  let ran = false;
  assert.deepEqual(await startupDeadline(async () => { ran = true; }, 100, owner.signal), { state: 'cancelled' });
  assert.equal(ran, false);
});

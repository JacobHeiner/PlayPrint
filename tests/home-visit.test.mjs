import test from 'node:test';
import assert from 'node:assert/strict';
import { homeActivityCutoff } from '../app/domain/home-activity-window.js';
import { beginHomeVisit, readHomeVisit } from '../app/services/home-visit.js';

const day = 86_400_000;
test('no history, 1, 4 and 7 days use seven days; 14 and 30 days use the prior visit', () => {
  const now = Date.now();
  for (const days of [null,1,4,7,14,30])
    assert.equal(homeActivityCutoff(now, days ? now-days*day : null), now-Math.max(7,days||0)*day);
  assert.equal(homeActivityCutoff(now, now + 1), now-7*day);
});

test('two devices share the account checkpoint but reload keeps the original window in the first tab', async () => {
  const before = Date.now()-30*day;
  const stored = new Map([['apps/playprint/users/viewer/preferences/homeVisitV1', before]]);
  const storage = () => {
    const tab = new Map();
    return { getItem: key => tab.get(key), setItem: (key,value) => tab.set(key,value) };
  };
  let transactions = 0;
  const fs = {
    doc: (_, ...parts) => parts.join('/'), serverTimestamp: () => Date.now(),
    runTransaction: async (_, work) => {
      transactions++;
      return work({
        get: async ref => ({ data: () => ({lastVisit: {toMillis: () => stored.get(ref)}}) }),
        set: (ref, {lastVisit}) => stored.set(ref,lastVisit),
      });
    },
  };
  const uid = 'viewer', first = storage(), second = storage();
  assert.equal((await beginHomeVisit(fs, {}, uid, first, () => true)).previous, before);
  const checkpoint = stored.values().next().value;
  assert.deepEqual(readHomeVisit(first, uid), {previous: before});
  assert.equal((await beginHomeVisit(fs, {}, uid, first, () => true)).previous, before);
  assert.equal((await beginHomeVisit(fs, {}, uid, second, () => true)).previous, checkpoint);
  assert.equal(transactions, 2);
  assert.equal(readHomeVisit(first, 'other'), undefined);
  assert.equal(await beginHomeVisit(fs, {}, 'other', first, () => false), undefined);
  assert.equal(transactions, 2);
});

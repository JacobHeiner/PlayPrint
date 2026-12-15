import test from 'node:test';
import assert from 'node:assert/strict';
import { ReviewPager } from '../app/services/review-feeds.js';

const review = (id, authorId = 'stranger', type = 'review') => ({
  id: String(id), data: () => ({ authorId, type, time: id }),
});

function fixture(docs, failAt = -1) {
  const limits = [];
  const fs = {
    orderBy: () => ({}),
    query: (_, ...filters) => filters,
    startAfter: doc => ({ after: doc.id }),
    limit: n => ({ limit: n }),
    getDocsFromServer: async request => {
      let rows = docs;
      const after = request.find(entry => entry.after)?.after;
      if (after) rows = rows.slice(rows.findIndex(row => row.id === after) + 1);
      const limit = request.find(entry => entry.limit).limit;
      limits.push(limit);
      if (limits.length === failAt) throw { code: 'unavailable' };
      rows = rows.slice(0, limit);
      return { docs: rows, size: rows.length };
    },
  };
  return { limits, pager: new ReviewPager('Global', fs, {}, 'viewer',
    new Set(['friend']), new Set(), false, undefined, true) };
}

test('Home Global advances in five-eligible-item pages, omits self and friends, and continues into older history', async () => {
  const docs = [review(99, 'friend'), review(98, 'viewer'), review(97, 'stranger', 'status'),
    ...Array.from({length:11}, (_, i) => review(96 - i))];
  const { pager, limits } = fixture(docs);
  const rows = new Map();
  assert.equal(await pager.page(rows, () => true), true);
  assert.deepEqual([...rows.keys()], ['96', '95', '94', '93', '92']);
  assert.equal(await pager.page(rows, () => true), true);
  assert.equal(rows.size, 10);
  assert.equal(await pager.page(rows, () => true), false);
  assert.equal(rows.size, 11);
  assert.deepEqual(limits, [5, 5, 5]);
});

test('Home Global bounded sparse scan is not falsely treated as an exhausted feed', async () => {
  const { pager, limits } = fixture([
    ...Array.from({length:20}, (_, i) => review(30 - i, 'friend')), review(1),
  ]);
  const rows = new Map();
  assert.equal(await pager.page(rows, () => true), true);
  assert.equal(rows.size, 0);
  assert.deepEqual(limits, [5, 5, 5, 5]);
  assert.equal(await pager.page(rows, () => true), false);
  assert.deepEqual([...rows.keys()], ['1']);
});

test('Home Global resumes a partially loaded page after a temporary transport failure', async () => {
  const { pager } = fixture([review(10, 'friend'), ...Array.from({length:9}, (_, i) => review(9 - i))], 2);
  const rows = new Map();
  await assert.rejects(pager.page(rows, () => true), { code:'unavailable' });
  assert.equal(rows.size, 4);
  assert.equal(await pager.page(rows, () => true, 1), true);
  assert.deepEqual([...rows.keys()], ['9','8','7','6','5']);
});

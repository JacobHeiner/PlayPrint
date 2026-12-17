import assert from 'node:assert/strict';
import test from 'node:test';
import { loadProfileReviewPage, reviewLibraryPageSize, continuationReview } from '../app/services/profile-review-cursor.js';

const author = 'reviewer';
function fixture(count, audiences = ['public']) {
  let checks = 0;
  const reads = [];
  let pageSize = reviewLibraryPageSize;
  const rows = Array.from({length: count}, (_, i) => ({
    authorId: author, type: 'review', time: Math.floor(i / 3), id: String(i).padStart(4, '0'),
  })).reverse();
  const fs = {
    doc: (_db, ...parts) => parts.join('/'),
    collection: (ref, name) => ref + '/' + name,
    where: (...args) => ['where', ...args],
    orderBy: (...args) => ['order', ...args],
    startAfter: doc => ['after', doc.id],
    limit: size => ['limit', size],
    query: (path, ...filters) => ({path, filters}),
    getDocFromServer: async path => {
      assert.match(path, /reviewer\/sections\/reviews$/);
      const value = audiences[Math.min(checks++, audiences.length - 1)];
      if (value === 'denied') throw {code: 'permission-denied'};
      return {data: () => ({audience: value === 'moving' ? 'public' : value, content: {moving: value === 'moving'}})};
    },
    getDocsFromServer: async ({path, filters}) => {
      reads.push({path, filters});
      assert.deepEqual(filters.find(([op]) => op === 'order'), ['order', 'time', 'desc']);
      assert.deepEqual(filters.find(([op]) => op === 'limit'), ['limit', pageSize]);
      const cursor = filters.find(([op]) => op === 'after')?.[1];
      const index = cursor ? rows.findIndex(row => row.id === cursor) + 1 : 0;
      const docs = rows.slice(index, index + pageSize).map(row => ({id: row.id, data: () => row}));
      return {size: docs.length, docs};
    },
  };
  const db = {};
  return {reads, rows, load: (previous, allowed = () => true, size = reviewLibraryPageSize) => { pageSize = size; return loadProfileReviewPage(fs, db, 'public-feed', author, allowed, previous, undefined, size); }};
}

test('review continuation requests bounded cursor pages and keeps exact chronological tie order', async () => {
  const f = fixture(43);
  let state = await f.load();
  assert.equal(state.rows.length, reviewLibraryPageSize);
  assert.equal(state.rows[5].postId, f.rows[5].id);
  while (state.more) state = await f.load(state);
  assert.deepEqual(state.rows.map(row => row.postId), f.rows.map(row => row.id));
  assert.equal(f.reads.length, 3);
  assert.ok(f.reads.every(({path, filters}) => path === 'public-feed'
    && filters.some(([, field, op, value]) => field === 'authorId' && op === '==' && value === author)));
});

test('review continuation uses only the allowed audience and discards results on a privacy change', async () => {
  for (const value of ['private', 'moving', 'denied', 'friends']) {
    const f = fixture(8, [value]);
    assert.equal(await f.load(undefined, a => a === 'public'), null);
    assert.equal(f.reads.length, 0);
  }
  const publicToPrivate = fixture(8, ['public', 'private']);
  assert.equal(await publicToPrivate.load(), null);
  assert.equal(publicToPrivate.reads.length, 1);
  const friends = fixture(8, ['friends']);
  assert.ok(await friends.load());
  assert.match(friends.reads[0].path, /reviewer\/sections\/reviews\/posts$/);
});

test('the pull tab requires the next exact authorized review and reads only six rows', async () => {
  const f = fixture(9);
  const state = await f.load(undefined, () => true, 6);
  const ids = f.rows.slice(0, 5).map(row => row.id);
  assert.equal(state.rows.length, 6);
  assert.equal(continuationReview(state, ids)?.postId, f.rows[5].id);
  for (const count of [2, 3, 4]) assert.equal(continuationReview(state, ids.slice(0, count))?.postId, f.rows[count].id);
  assert.equal(continuationReview(state, ids.slice(0, 1)), undefined);
  assert.equal(continuationReview(state, [...ids].reverse()), undefined);
  assert.equal(continuationReview(state, ids.slice(1)), undefined);
  assert.equal(continuationReview(state, [...ids.slice(0, 4), ids[3]]), undefined);
  assert.equal(continuationReview({ ...state, rows: state.rows.slice(0, 5) }, ids), undefined);
  assert.equal(continuationReview(null, ids), undefined);
});

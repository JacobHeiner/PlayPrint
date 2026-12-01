import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryOrder, popularSorts, qualifiesForPopularUpdate, reactionOrder } from '../app/domain/popular-sort.js';

test('popular sorts use counts and newest review to break ties', () => {
  const rows = [{ time: 1, feedLikes: 5 }, { time: 3, feedLikes: 0 }, { time: 2, feedLikes: 5 }];
  assert.deepEqual(rows.sort(reactionOrder).map(row => row.time), [2, 1, 3]);
});

test('the 24 option picker excludes unrated categories and preserves valid zero scores', () => {
  const post = (time, music) => ({ time, breakdown: { groups: [{}, {}, { items: [null, null, music] }] } });
  const rows = [post(1, 0), post(2, 'NA'), post(3, 4), post(4, 4), post(5, null)];
  assert.equal(popularSorts.length, 24);
  assert.deepEqual(categoryOrder(rows, 'item:2:2').map(row => row.time), [4, 3, 1]);
});

test('Popular arrivals must qualify for the current ranking, including valid zero ratings', () => {
  const now = Date.UTC(2026, 11, 1);
  const post = { time: now, score: null, breakdown: { groups: [{}, {}, { items: [null, null, 0] }] } };
  assert.equal(qualifiesForPopularUpdate(post, 'reactions', now), true);
  assert.equal(qualifiesForPopularUpdate(post, 'score', now), false);
  assert.equal(qualifiesForPopularUpdate(post, 'item:2:2', now), true);
  assert.equal(qualifiesForPopularUpdate(post, 'item:0:1', now), false);
  assert.equal(qualifiesForPopularUpdate(post, 'reactions', now + 8 * 24 * 60 * 60 * 1000), false);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { friendsOrder, newest, popularOrder, reviewWeek } from '../app/domain/feed-order.js';

const review = (postId, authorId, time, feedLikes = 0) => ({ postId, authorId, time, feedLikes });

test('Friends shows each author’s latest review before additional reviews', () => {
  const a = review('a', 'anna', 105);
  const b = review('b', 'bo', 80);
  const older = review('c', 'anna', 100);
  const next = review('d', 'anna', 111);
  assert.deepEqual(friendsOrder([older, b, a]), { latest: [a, b], older: [older] });
  assert.deepEqual(friendsOrder([older, b, a, next]), { latest: [next, b], older: [a, older] });
});

test('Global breaks timestamp ties consistently with a descending Firestore cursor', () => {
  const a = review('a', 'anna', 105);
  const b = review('b', 'bo', 105);
  assert.deepEqual([a, b].sort(newest), [b, a]);
});

test('Popular ranks recent reviews before older ones and breaks likes ties by publication', () => {
  const cutoff = 10 * reviewWeek;
  const older = review('older', 'anna', cutoff - 1, 200);
  const recent = review('recent', 'bo', cutoff, 3);
  const newer = review('newer', 'cam', cutoff + 1, 3);
  const moreLiked = review('moreLiked', 'dan', cutoff, 4);
  assert.deepEqual([older, recent, newer, moreLiked].sort(popularOrder(cutoff)),
    [moreLiked, newer, recent, older]);
});

test('Friends merges your reviews by date below friend heads and within the loaded page', () => {
  const head = review('head', 'anna', 120);
  const otherHead = review('other', 'bo', 70);
  const older = review('older', 'anna', 90);
  const ownRecent = review('own-recent', 'me', 110);
  const ownOld = review('own-old', 'me', 80);
  const own = [ownOld, ownRecent];
  assert.deepEqual(friendsOrder([head, otherHead, older], own, true),
    { latest: [head, otherHead], older: [ownRecent, older] });
  assert.deepEqual(friendsOrder([head, otherHead, older], own),
    { latest: [head, otherHead], older: [ownRecent, older, ownOld] });
});

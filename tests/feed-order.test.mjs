import assert from 'node:assert/strict';
import test from 'node:test';
import { additionalFriendReviews, filterUnseenAdditionalReviews, friendsOrder, globalRecentReviews, newest, popularOrder, reviewWeek } from '../app/domain/feed-order.js';

const review = (postId, authorId, time, feedLikes = 0) => ({ postId, authorId, time, feedLikes, type: 'review' });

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

test('Friends merges only your latest review by date below friend heads', () => {
  const head = review('head', 'anna', 120);
  const otherHead = review('other', 'bo', 70);
  const older = review('older', 'anna', 90);
  const ownRecent = review('own-recent', 'me', 110);
  const ownOld = review('own-old', 'me', 80);
  const own = [ownOld, ownRecent];
  assert.deepEqual(friendsOrder([head, otherHead, older], own, true),
    { latest: [head, otherHead], older: [ownRecent, older] });
  assert.deepEqual(friendsOrder([head, otherHead, older], own),
    { latest: [head, otherHead], older: [ownRecent, older] });
});


test('Additional friend reviews use distinct loaded IDs and a rolling 48 hour window', () => {
  const now = 4 * reviewWeek;
  const cutoff = now - 48 * 60 * 60 * 1000;
  const a = review('a', 'anna', now - 100);
  const b = review('b', 'bo', now - 200);
  const c = review('c', 'cam', now - 300);
  const old = review('old', 'anna', cutoff - 1);
  const boundary = review('boundary', 'anna', cutoff);
  const recent = review('recent', 'anna', now - 1000);
  const other = review('other', 'bo', now - 2000);
  const own = { ...review('own', 'me', now - 400), local: true };
  const { latest, older } = friendsOrder([{ ...recent }, a, b, c, old, boundary, recent, other], [own]);
  assert.deepEqual(latest, [a, b, c]);
  assert.deepEqual(older, [own, recent, other, boundary, old]);
  assert.deepEqual([...additionalFriendReviews(latest, older, now)], [
    ['anna', [recent, boundary]],
    ['bo', [other]],
  ]);
  assert.deepEqual([...additionalFriendReviews(latest, older, now + 1)], [
    ['anna', [recent]],
    ['bo', [other]],
  ]);
});

test('Global groups distinct recent reviews and leaves older cards in chronological order', () => {
  const now = 4 * reviewWeek;
  const head = review('head', 'a', now - 1);
  const other = review('other', 'b', now - 2);
  const extra = review('extra', 'a', now - 3);
  const old = review('old', 'a', now - 2 * 24 * 60 * 60 * 1000 - 1);
  const { primary, groups } = globalRecentReviews([old, extra, head, other, { ...extra }], now);
  assert.deepEqual(primary, [head, other, old]);
  assert.deepEqual(groups.get('a'), [extra]);
});

test('Additional review counts exclude acknowledged rows and omit empty groups', () => {
  const rows = Array.from({ length: 8 }, (_, i) => review('review-' + i, 'anna', 100 - i));
  const seen = new Set(rows.slice(0, 6).map(row => row.postId));
  seen.add('seen');
  const available = new Map([['anna', rows], ['bo', [review('seen', 'bo', 90)]]]);
  const unseen = filterUnseenAdditionalReviews(available, row => !seen.has(row.postId));
  assert.equal(unseen.get('anna').length, 2);
  assert.equal(unseen.has('bo'), false);
  assert.equal(filterUnseenAdditionalReviews(new Map([['anna', [rows[7]]]]), () => true).get('anna').length, 1);
});

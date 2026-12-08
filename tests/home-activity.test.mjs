import test from 'node:test';
import assert from 'node:assert/strict';
import { canAutoPageHomeFeed, chronologicalHomeActivity, friendsFirstHomeActivity, isSharedHomeStatus } from '../app/domain/home-activity.js';

const status = (id, data = {}) => ({
  postId: encodeURIComponent(`friend:status:v7-delete-aware:${id}`),
  type: 'status', authorId: 'friend', name: 'Game', gameId: 'exact-edition',
  time: 450, action: 'Started playing', feedShared: true, ...data,
});
const review = (id, time) => ({
  postId: id, type: 'review', authorId: 'friend', time, gameId: 'original-edition',
});

test('same-author reviews and multiple statuses interleave in a single chronological order', () => {
  const oldest = review('r1', 100), middle = review('r2', 310);
  const played = status('one', { time: 160 }), paused = status('two', { time: 400, action: 'Paused playing' });
  const completed = status('three', { time: 310, action: 'Completed' });
  const output = chronologicalHomeActivity([played, paused, oldest, played, middle, completed], 1_000);
  assert.deepEqual(output, [paused, middle, completed, played, oldest]);
  assert.strictEqual(output[1], middle);
});

test('explicit off, old/foreign IDs, absent flags and local records stay out without changing ordinary activity', () => {
  const rows = [
    status('off', { feedShared: false }), status('absent', { feedShared: undefined }),
    status('legacy', { postId: 'friend:status:exact-edition:450' }),
    status('foreign', { authorId: 'different' }), status('local', { local: true }),
    status('bad-label', { action: 'some other activity' }), status('bad-time', { time: 400_000 }),
  ];
  assert.equal(rows.some(row => isSharedHomeStatus(row, 1_000)), false);
  const stopped = status('stopped', { action: 'Dropped' });
  assert.deepEqual(chronologicalHomeActivity([...rows, stopped], 1_000), [stopped]);
  assert.equal(rows.length, 7);
});

test('friends precede the viewer even when the viewer posted most recently, with stable group chronology', () => {
  const freshOwn = { ...review('own1', 900), authorId: 'viewer', local: true };
  const oldOwn = { ...review('own2', 100), authorId: 'viewer', local: true };
  const friends = [review('friend-later', 800), status('friend-status', { time: 700 }), review('friend-earlier', 600)];
  assert.deepEqual(friendsFirstHomeActivity([freshOwn, ...friends.slice().reverse(), oldOwn], 'viewer', 1000), [...friends, freshOwn, oldOwn]);
  assert.deepEqual(friendsFirstHomeActivity([freshOwn, oldOwn], 'viewer', 1000), [freshOwn, oldOwn]);
});

test('collapsed-only pages cannot cause unlimited automatic startup pagination', () => {
  assert.equal(canAutoPageHomeFeed(undefined, 0), true);
  for (let i = 0; i < 50; i++) assert.equal(canAutoPageHomeFeed(0, 0), false);
  assert.equal(canAutoPageHomeFeed(0, 6), false);
  assert.equal(canAutoPageHomeFeed(0, 100), true);
  assert.equal(canAutoPageHomeFeed(100, 70), false);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { friendGameStatus, selectFriendGameActivity, stoppedWindow } from '../app/domain/friend-game-activity.js';

const now = 1_800_000_000_000;
const post = (authorId, action, time, gameId = 'igdb:42') => ({
  type: 'status', authorId, action, time, gameId, postId: `${authorId}:${time}`,
});

test('normalizes existing status actions without confusing completed and stopped states', () => {
  assert.equal(friendGameStatus(post('a', 'Started playing again', now)), 'Playing');
  assert.equal(friendGameStatus(post('a', 'Paused playing', now)), 'Paused');
  assert.equal(friendGameStatus(post('a', 'Completed', now)), 'Completed');
  assert.equal(friendGameStatus(post('a', 'Dropped', now)), 'Stopped');
});

test('keeps one latest qualifying status per mutual friend and sorts status groups', () => {
  const rows = selectFriendGameActivity([
    post('paused', 'Paused playing', now - 20),
    post('playing', 'Started playing', now - 100),
    post('playing', 'Completed', now - 50),
    post('completed', 'Completed', now - 30),
    post('stopped', 'Dropped', now - 10),
    post('stranger', 'Started playing', now),
    post('other-game', 'Started playing', now, 'igdb:99'),
  ], new Set(['playing', 'paused', 'completed', 'stopped']), new Set(['igdb:42']), now);
  assert.deepEqual(rows.map(row => [row.authorId, row.status]), [
    ['paused', 'Paused'], ['completed', 'Completed'], ['playing', 'Completed'], ['stopped', 'Stopped'],
  ]);
});

test('completed activity uses the existing seven day window and stopped activity uses the provisional 30 day window', () => {
  assert.deepEqual(selectFriendGameActivity([
    post('recent-complete', 'Completed', now - 6 * 86400000),
    post('old-complete', 'Started playing', now - 10 * 86400000),
    post('old-complete', 'Completed', now - 8 * 86400000),
    post('recent-stop', 'Dropped', now - 29 * 86400000),
    post('old-stop', 'Dropped', now - 31 * 86400000),
  ], new Set(['recent-complete', 'old-complete', 'recent-stop', 'old-stop']), new Set(['igdb:42']), now)
    .map(row => row.authorId), ['recent-complete', 'recent-stop']);
  assert.equal(stoppedWindow, 30 * 86400000);
});

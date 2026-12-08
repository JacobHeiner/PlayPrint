import assert from 'node:assert/strict';
import test from 'node:test';
import { priorityPlayingGames, priorityProfileActivity, publishedPrimaryEventId, readPrimaryGame, samePrimaryGame,
  verifiedPrimaryGame } from '../app/domain/primary-game.js';
import { clearPrimaryForActivity, clearPrimaryForDeletedEvent } from '../app/services/primary-game-state.js';
import { readActivityAudience } from '../app/services/activity-visibility.js';
import { activityStatusId } from '../app/services/activity-sync.js';

const event = (gameId, id, time, status = 'Playing') => ({ gameId, id, time, status, name: gameId });
const alpha = event('igdb:alpha', 'older-playing', 1);
const beta = event('igdb:beta', 'newer-playing', 2);
const primary = { gameId: alpha.gameId, eventId: alpha.id };
const stop = event(alpha.gameId, 'ended', 3, 'Paused');

test('the exact active Primary Game outranks a newer game; removing it restores newest-playing priority', () => {
  assert.deepEqual(priorityPlayingGames([beta, alpha], primary, activityStatusId), [alpha, beta]);
  assert.equal(priorityProfileActivity([beta, alpha], primary, activityStatusId), alpha);
  assert.equal(priorityProfileActivity([beta, alpha], null, activityStatusId), beta);
  assert.equal(priorityProfileActivity([beta, alpha, stop], primary, activityStatusId), beta);
  assert.equal(priorityProfileActivity([alpha, stop], primary, activityStatusId), stop);
  assert.equal(priorityProfileActivity([], primary, activityStatusId), undefined);
});

test('a pause/stop/finish or a later re-start invalidates an earlier star; no fallback alias', () => {
  for (const status of ['Paused', 'Completed', 'Dropped', 'Playing']) {
    assert.equal(verifiedPrimaryGame([alpha, event(alpha.gameId, 'another', 3, status)], primary, activityStatusId), undefined);
  }
  assert.equal(verifiedPrimaryGame([event('same-title-different-edition','older-playing',2)], primary, activityStatusId), undefined);
  assert.equal(priorityProfileActivity([alpha, stop], primary, activityStatusId, e => e !== stop), undefined, 'fallback must not resurrect an older row for same game');
});

test('activity and exact deletion transactions clear invalid Primary Game without replacing unrelated content', () => {
  const updates = [];
  const transaction = { update: (...args) => updates.push(args) };
  const settings = { audience: 'friends', content: { primaryGame: primary, moving: true, other: 'keep' } };
  clearPrimaryForActivity(transaction, 'status', settings, JSON.stringify([alpha, beta]), new Set(), activityStatusId, row => row.gameId);
  clearPrimaryForDeletedEvent(transaction, 'status', settings, beta.id);
  assert.deepEqual(updates, []);
  clearPrimaryForActivity(transaction, 'status', settings, JSON.stringify([alpha, stop]), new Set(), activityStatusId, row => row.gameId);
  clearPrimaryForActivity(transaction, 'status', settings, JSON.stringify([alpha]), new Set([alpha.id]), activityStatusId, row => row.gameId);
  clearPrimaryForDeletedEvent(transaction, 'status', settings, alpha.id);
  assert.deepEqual(updates, Array.from({length:3}, () => ['status', { content: { moving:true, other:'keep' } }]));
});

test('shared hint exists only in allowed activity settings; malformed IDs are not accepted', async () => {
  const make = (audience, moving) => ({ doc: () => 'path', getDocFromServer: async () =>
    ({ data: () => ({ audience, content: { moving, primaryGame: primary } }) }) });
  assert.deepEqual((await readActivityAudience(make('friends'), {}, 'person', 'activity')).primaryGame, primary);
  assert.equal((await readActivityAudience(make('private'), {}, 'person', 'activity')).primaryGame, undefined);
  assert.equal((await readActivityAudience(make('public', true), {}, 'person', 'activity')).primaryGame, undefined);
  assert.equal((await readActivityAudience(make('public'), {}, 'person', 'reviews')).primaryGame, undefined);
  assert.equal(readPrimaryGame({ gameId:'igdb:1', eventId: 4 }), null);
  assert.equal(samePrimaryGame(primary, {...primary}), true);
  assert.equal(publishedPrimaryEventId('author', encodeURIComponent('author:status:one')), 'status:one');
  assert.equal(publishedPrimaryEventId('author', encodeURIComponent('other:status:one')), '');
});

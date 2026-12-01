import test from 'node:test';
import assert from 'node:assert/strict';
import { audienceOf, sharedLists, readSharedLists } from '../app/services/profile-sections.js';

test('missing profile section preferences default to public while explicit choices persist', () => {
  assert.equal(audienceOf(undefined), 'public');
  assert.equal(audienceOf(null), 'public');
  assert.equal(audienceOf('private'), 'private');
  assert.equal(audienceOf('friends'), 'friends');
  assert.equal(audienceOf('public'), 'public');
});

test('shared tier list data retains all assigned games and excludes draft-only games', () => {
  const shared = sharedLists('tierLists', [{
    id: 'custom-1', name: 'Favorites',
    tiers: { S: ['game-a'], A: ['game-b'], B: [], C: [], D: [], F: [] },
    pool: ['draft-only'],
  }]);
  assert.deepEqual(readSharedLists(shared), [{
    title: 'Favorites',
    groups: [{ label: 'S', games: ['game-a'] }, { label: 'A', games: ['game-b'] }],
  }]);
  assert.equal(JSON.stringify(shared).includes('draft-only'), false);
});

test('shared Game Shelf collections retain all games for visitor views', () => {
  const shared = sharedLists('gameShelf', [{ name: 'Co-op', games: ['game-a', { id: 'game-b' }] }]);
  assert.deepEqual(readSharedLists(shared), [{ title: 'Co-op', groups: [{ label: '', games: ['game-a', 'game-b'] }] }]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { audienceOf, sharedLists, readSharedLists, readSharedSection } from '../app/services/profile-sections.js';

test('missing profile section preferences default to public while explicit choices persist', () => {
  assert.equal(audienceOf(undefined), 'public');
  assert.equal(audienceOf(null), 'public');
  assert.equal(audienceOf('private'), 'private');
  assert.equal(audienceOf('friends'), 'friends');
  assert.equal(audienceOf('public'), 'public');
});

test('conflicting audience values resolve to the most restrictive selection', () => {
  assert.equal(audienceOf(['public', 'friends', 'private']), 'private');
  assert.equal(audienceOf({ public: true, friends: true, private: false }), 'friends');
  assert.equal(audienceOf(['public']), 'public');
  assert.equal(audienceOf({ public: false }), 'private');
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

test('migrated private tier lists remain excluded from profile sharing', () => {
  const shared = sharedLists('tierLists', [
    { id: 'legacy-private', name: 'Private progress', _legacyPrivate: true, tiers: { S: ['private-game'] } },
    { id: 'normal', name: 'Shared list', tiers: { A: ['shared-game'] } },
  ]);
  assert.deepEqual(readSharedLists(shared), [{
    title: 'Shared list',
    groups: [{ label: 'A', games: ['shared-game'] }],
  }]);
  assert.equal(JSON.stringify(shared).includes('private-game'), false);
});

test('shared Game Shelf collections retain all games for visitor views', () => {
  const shared = sharedLists('gameShelf', [{ name: 'Co-op', games: ['game-a', { id: 'game-b' }] }]);
  assert.deepEqual(readSharedLists(shared), [{ title: 'Co-op', groups: [{ label: '', games: ['game-a', 'game-b'] }] }]);
});

test('shared section reads distinguish missing, permission denied, and unexpected failures', async () => {
  const db = {};
  const makeFs = getDocFromServer => ({
    doc: (_database, ...path) => path.join('/'),
    getDocFromServer,
  });
  const missing = await readSharedSection(makeFs(async () => ({ exists: () => false })), db, 'player-1', 'tierLists');
  assert.equal(missing, null);

  const available = await readSharedSection(makeFs(async path => {
    assert.equal(path, 'apps/playprint/profileSections/player-1/sections/tierLists');
    return { exists: () => true, data: () => ({ audience: 'public', content: { lists: [{ title: 'Favorites' }] } }) };
  }), db, 'player-1', 'tierLists');
  assert.deepEqual(available, { status: 'available', content: { lists: [{ title: 'Favorites' }] } });

  const restricted = await readSharedSection(makeFs(async () => { throw { code: 'permission-denied' }; }), db, 'player-1', 'tierLists');
  assert.deepEqual(restricted, { status: 'restricted' });

  await assert.rejects(readSharedSection(makeFs(async () => { throw { code: 'unavailable' }; }), db, 'player-1', 'tierLists'));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { favoriteCoverUrl, favoriteId, moveFavorite, normalizeFavorites } from '../app/domain/favorites.js';

test('legacy favorites keep their original order while gaps and duplicates are removed', () => {
  assert.deepEqual(normalizeFavorites([null, 'game-02', 'igdb:310', 'game-02', null, 'Game title']),
    ['game-02', 'igdb:310', 'Game title']);
  assert.deepEqual(normalizeFavorites({ favorites: ['game-01'] }), []);
});

test('custom favorites round trip with older IDs in a list of eight', () => {
  const custom = { id: 'igdb:31', name: 'Custom artwork', cover: 'https://example.com/cover.png' };
  const favorites = [custom, ...Array.from({ length: 8 }, (_, i) => `game-${i}`)];
  const stored = normalizeFavorites(JSON.parse(JSON.stringify(favorites)));
  assert.deepEqual(stored, favorites.slice(0, 8));
  assert.equal(favoriteId(stored[0]), 'igdb:31');
  assert.deepEqual(normalizeFavorites([{ ...custom, cover: 'broken' }]), ['igdb:31']);
  assert.equal(favoriteCoverUrl('javascript:alert(1)'), '');
  assert.equal(favoriteCoverUrl('https://user@example.com/cover.png'), '');
});

test('moving across rows retains custom artwork and shifts occupied destinations', () => {
  const custom = { id: 'a', cover: 'https://example.com/cover.png' };
  const original = [custom, 'b', 'c', 'd', 'e', 'f', null, null];
  assert.deepEqual(moveFavorite(original, 0, 5), ['b', 'c', 'd', 'e', 'f', custom, null, null]);
  assert.deepEqual(moveFavorite(original, 1, 7), [custom, null, 'c', 'd', 'e', 'f', null, 'b']);
  assert.equal(original[0], custom);
});

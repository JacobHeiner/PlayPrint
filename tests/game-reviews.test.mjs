import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reviewGameIds, scoreHistory } from '../app/domain/game-reviews.js';
import { canonical, mapGameMatches } from '../app/services/catalog.js';
import { rankGames } from '../app/domain/search.js';

test('Echoes of Wisdom legacy and IGDB routes share review IDs without rewriting them', () => {
  const official = { id: 'igdb:306149', name: 'The Legend of Zelda: Echoes of Wisdom' };
  const legacy = { id: 'custom:echoes of wisdom', name: 'Echoes of Wisdom' };
  const games = [official, legacy, { id: 'igdb:99', name: 'Echoes of Wisdom Remastered' }];
  assert.deepEqual(new Set(reviewGameIds(official, games, canonical)),
    new Set(reviewGameIds(legacy, games, canonical)));
  assert.ok(reviewGameIds(legacy, games, canonical).includes(official.id));
  assert.ok(!reviewGameIds(legacy, games, canonical).includes('igdb:99'));
  assert.deepEqual(reviewGameIds(official, [...games, { ...official, id: 'igdb:100' }], canonical), [official.id]);
});

test('community history averages every published review, including repeated reviews by one player', () => {
  const posts = [
    { postId: 'c', authorId: 'one', time: 3, score: 100 },
    { postId: 'a', authorId: 'one', time: 1, score: 90 },
    { postId: 'b', authorId: 'two', time: 2, score: 65 },
  ];
  assert.deepEqual(scoreHistory(posts), [{ time: 1, average: 90 }, { time: 2, average: 77.5 }, { time: 3, average: 85 }]);
});

test('short title searches use popularity and exact searches prefer the requested release', () => {
  const games = mapGameMatches([
    { id: 1, name: 'Mario Kart 8', category: 0, total_rating_count: 2000 },
    { id: 2, name: 'Mario Kart 8 Deluxe', category: 3, game_type: { type: 'Port' }, version_parent: 1, total_rating_count: 9000 },
    { id: 3, name: 'Mario Kart 8', category: 3, game_type: { type: 'Port' }, version_parent: 1 },
    { id: 4, name: 'Mario Kart 8 Randomizer', category: 0 },
  ]);
  assert.deepEqual(games.map(game => game.id), ['igdb:1', 'igdb:2']);
  assert.deepEqual(rankGames(games, 'Mario Kar').map(game => game.id), ['igdb:2', 'igdb:1']);
  assert.deepEqual(rankGames(games, 'Mario Kart 8').map(game => game.id), ['igdb:1', 'igdb:2']);
  assert.equal(rankGames(games, 'Mario Kart 8 Deluxe')[0].id, 'igdb:2');
});

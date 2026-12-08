import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correctedReviewDisplayGameId, correctedReviewSourceIds, historicalReviewDisplayDecision, reviewGameIds, scoreHistory } from '../app/domain/game-reviews.js';
import { canonical, catalog, gameFor, gameKey, gameMetadataFor, loadGameCatalog, mapGameMatches, pp660Register, resolveReviewGame } from '../app/services/catalog.js';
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

test('independent editions keep exact review identity when normalized titles collide', () => {
  loadGameCatalog();
  const pairs = [
    ['igdb:1001', 'igdb:1002', 'The Legend of Zelda: Ocarina of Time'],
    ['igdb:1003', 'igdb:1004', 'Resident Evil 4'],
    ['igdb:1005', 'igdb:1006', 'Dead Space'],
    ['igdb:1007', 'igdb:1008', 'Silent Hill 2'],
    ['igdb:1009', 'igdb:1010', "Demon's Souls"],
  ];
  for (const [originalId, remakeId, name] of pairs) {
    const original = { id: originalId, name, meta: { image: 'original-cover' } };
    const remake = { id: remakeId, name, meta: { image: 'remake-cover' } };
    pp660Register(original);
    pp660Register(remake);
    assert.equal(resolveReviewGame(name, remakeId)?.id, remakeId);
    assert.equal(resolveReviewGame(name, originalId)?.id, originalId);
    assert.equal(gameFor(name), undefined);
    assert.equal(gameMetadataFor(originalId, name).image, 'original-cover');
    assert.equal(gameMetadataFor(remakeId, name).image, 'remake-cover');
    assert.equal(gameMetadataFor('custom:unknown', name), undefined);
    assert.equal(resolveReviewGame(name)?.id, undefined,
      'a title alone cannot select one of multiple independently cataloged editions');
    assert.deepEqual(reviewGameIds(original, catalog, canonical), [originalId]);
    assert.deepEqual(reviewGameIds(remake, catalog, canonical), [remakeId]);
    assert.equal(gameKey({ name, gameId: remakeId }), remakeId);
    const reviews = [
      { id: originalId + ':review', gameId: originalId, name, finalScore: 40 },
      { id: remakeId + ':review', gameId: remakeId, name, finalScore: 90 },
    ];
    const forGame = game => reviews.filter(review => new Set(reviewGameIds(game, catalog, canonical)).has(gameKey(review)));
    assert.deepEqual(forGame(original), [reviews[0]]);
    assert.deepEqual(forGame(remake), [reviews[1]]);
    assert.equal(forGame(original).reduce((total, review) => total + review.finalScore, 0) / forGame(original).length, 40);
    assert.equal(forGame(remake).reduce((total, review) => total + review.finalScore, 0) / forGame(remake).length, 90);
  }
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

test('one-time Ocarina review association leaves IDs, scores, statuses, and other editions intact', () => {
  const title = 'The Legend of Zelda: Ocarina of Time';
  const cutoff = Date.parse('2026-12-08T06:35:23.943Z');
  const remake = { id: 'igdb:405460', name: title };
  const original = { id: 'igdb:1029', name: title };
  const legacy = { id: 'game-01', name: title };
  const review = Object.freeze({ postId: 'immutable-post', gameId: legacy.id, name: title, time: cutoff, type: 'review', score: 99 });
  assert.deepEqual(correctedReviewSourceIds(remake), [legacy.id]);
  assert.deepEqual(correctedReviewSourceIds(original), []);
  assert.equal(correctedReviewDisplayGameId(review), remake.id);
  assert.equal(correctedReviewDisplayGameId({ gameId: legacy.id, name: title, saved: cutoff }), remake.id);
  assert.equal(historicalReviewDisplayDecision(review, remake), true);
  assert.equal(historicalReviewDisplayDecision(review, original), false);
  assert.equal(historicalReviewDisplayDecision(review, legacy), false);
  assert.equal(review.gameId, legacy.id);
  assert.equal(review.postId, 'immutable-post');
  assert.equal(review.score, 99);

  for (const unaffected of [
    { ...review, gameId: original.id },
    { ...review, gameId: 'igdb:1039', name: title + ' 3D' },
    { ...review, gameId: 'rawg:1019942' },
    { ...review, gameId: 'custom:ocarina of time' },
    { ...review, time: cutoff + 1 },
    { ...review, time: undefined },
    { ...review, time: 0 },
    { ...review, name: title + ' Remastered' },
    { ...review, type: 'status' },
  ]) {
    assert.equal(correctedReviewDisplayGameId(unaffected), undefined);
    assert.equal(historicalReviewDisplayDecision(unaffected, remake), false);
    assert.equal(historicalReviewDisplayDecision(unaffected, original), undefined);
  }
  assert.equal(historicalReviewDisplayDecision({ ...review, gameId: remake.id }, remake), true);
  assert.deepEqual(reviewGameIds(original, [original, remake, legacy], canonical), [original.id]);
  assert.deepEqual(reviewGameIds(legacy, [original, remake, legacy], canonical), [legacy.id]);
});

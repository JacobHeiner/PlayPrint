import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { ExploreReviews } from '../app/domain/explore.js';

const now = Date.UTC(2026, 10, 30);
const day = 86_400_000;
const review = (gameId, authorId, score, extra = {}) => ({
  type: 'review', name: gameId, gameId, authorId, score, time: now, ...extra,
});

test('Hidden Gems require strong community scores and evidence of low IGDB popularity', () => {
  const explore = new ExploreReviews();
  const popularity = new Map([
    ['obscure', 3], ['less obscure', 200], ['popular', 250], ['below threshold', 0], ['exact threshold', 0],
  ]);
  for (const [game, score] of [
    ['obscure', 95], ['less obscure', 95], ['popular', 100],
    ['unknown popularity', 100], ['below threshold', 79.99], ['exact threshold', 80],
  ]) explore.add(review(game, 'a', score));
  assert.deepEqual(explore.results('gems', id => popularity.get(id)).map(row => row.id),
    ['obscure', 'exact threshold', 'less obscure']);
});

test('The Hidden Gems review cap grows with distinct community reviewers', () => {
  const explore = new ExploreReviews();
  for (let i = 0; i < 7; i++) explore.add(review('candidate', String(i), 95));
  assert.equal(explore.results('gems', () => 3).length, 0);
  for (let i = 0; i < 150; i++) explore.add(review('known game', String(i), 60));
  assert.equal(explore.results('gems', () => 3)[0].id, 'candidate');
});

test('Explore keeps the latest review per player and calculates the four category statistics', () => {
  const explore = new ExploreReviews();
  const breakdown = (bonus, story, music) => ({
    bonus, groups: [{}, { items: [null, story] }, { items: [null, null, music] }],
  });
  explore.add(review('game', 'a', 82, { time: now - day, breakdown: breakdown(0, 4, 3) }));
  explore.add(review('game', 'a', 95, { breakdown: breakdown(2, 3, 5) }));
  explore.add(review('game', 'b', 85, { time: now - 31 * day, breakdown: breakdown(1, 5, 'NA') }));
  explore.add(review('other', 'b', 100, { type: 'status' }));
  const stats = ['awarded', 'trending', 'music', 'story'].map(category =>
    explore.results(category, () => undefined, now).map(row => row.value));
  assert.deepEqual(stats, [[3], [1], [5], [4]]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { discoveryMix, popularityTier, recommendGames } from '../app/domain/recommendations.js';
import { mapGameMatches } from '../app/services/catalog.js';
import { recommendationSeeds } from '../app/services/recommendation-seeds.js';

const makeGame = (id, name, count, genres = ['Adventure'], themes = ['Mystery'], extra = {}) => ({
  id: 'igdb:' + id,
  name,
  meta: { label: 'Main Game', igdbRatingCount: count, genres, themes, ...extra },
});
const seeds = mapGameMatches(recommendationSeeds);
const review = (game, score) => ({ id: game.id, name: game.name, score });
const counts = (rows) => [0, 1, 2].map(tier =>
  rows.filter(({ game }) => popularityTier(game) === tier).length);
const ids = (rows) => rows.map(({ game }) => game.id);

test('cold start has recognizable games and discovery without community or a live catalog', () => {
  const ranked = recommendGames(seeds, [], []);
  const [mainstream, middle, obscure] = counts(ranked);
  assert.equal(ranked.length, 20);
  assert.ok(mainstream >= 12 && middle >= 2 && obscure >= 1, [mainstream, middle, obscure]);
  assert.ok(ranked.every(({ reason }) => reason === undefined));
  assert.deepEqual(ranked, recommendGames(seeds, [], []));
  assert.deepEqual(ids(ranked), ids(recommendGames([...seeds].reverse(), [], [])));
});

test('casual, mixed, and niche review histories move the discovery mix gradually', () => {
  const mainstream = seeds.filter(game => popularityTier(game) === 0);
  const obscure = seeds.filter(game => popularityTier(game) === 2);
  const history = games => games.map(game => ({ game, score: 95 }));
  const casual = discoveryMix(history(mainstream.slice(0, 3)));
  const oneNiche = discoveryMix(history(obscure.slice(0, 1)));
  const mixed = discoveryMix(history([...mainstream.slice(0, 10), ...obscure.slice(0, 10)]));
  const niche = discoveryMix(history(obscure.slice(0, 17)));
  const poorlyRated = discoveryMix(obscure.slice(0, 17).map(game => ({ game, score: 50 })));
  assert.deepEqual(casual, [0.7, 0.2, 0.1]);
  assert.ok(oneNiche[2] < 0.16);
  assert.ok(mixed[2] > oneNiche[2] && mixed[2] < niche[2]);
  assert.ok(niche[2] >= 0.35);
  assert.deepEqual(poorlyRated, casual);
  assert.deepEqual(discoveryMix([{ game: undefined, score: 100 }]), casual);
  const cold = counts(recommendGames(seeds, [], []));
  const adapted = counts(recommendGames(seeds, obscure.slice(0, 15).map(game => review(game, 95)), []));
  assert.ok(adapted[2] > cold[2], [cold, adapted]);
});

test('well-rated metadata matches beat popularity and can explain the link', () => {
  const favorite = makeGame(1, 'Favorite', 900, ['Puzzle'], ['Mystery', 'Science Fiction']);
  const match = makeGame(2, 'Related', 650, ['Puzzle'], ['Mystery', 'Science Fiction']);
  const broad = makeGame(3, 'Broad', 8000, ['Puzzle'], ['Historical']);
  const rows = recommendGames([favorite, match, broad], [review(favorite, 95)], []);
  assert.deepEqual(ids(rows), [match.id, broad.id]);
  assert.equal(rows[0].reason, 'Because you enjoyed Favorite');
  assert.equal(rows[1].reason, undefined);
});

test('multiple low ratings outweigh a single weak negative signal', () => {
  const disliked = ['One', 'Two', 'Three', 'Four'].map((name, i) =>
    makeGame(i + 1, name, 500, ['Strategy'], ['Fantasy']));
  const related = makeGame(5, 'A Related Strategy', 8000, ['Strategy'], ['Fantasy']);
  const other = makeGame(6, 'Racer', 500, ['Racing'], ['Action']);
  const candidates = [...disliked, related, other];
  assert.equal(recommendGames([disliked[0], related, other], [review(disliked[0], 45)], [])[0].game.id, related.id);
  assert.equal(recommendGames(candidates, disliked.map(game => review(game, 45)), [])[0].game.id, other.id);
});

test('unrated games and unknown IGDB popularity remain eligible without invented values', () => {
  const unknown = makeGame(1, 'Unknown', undefined);
  const obscure = makeGame(2, 'Obscure', 0);
  assert.equal(popularityTier(unknown), undefined);
  assert.equal(popularityTier(obscure), 2);
  assert.equal(recommendGames([unknown, obscure], [], []).length, 2);
});

test('independent community ratings outweigh a single player and repeat reviews', () => {
  const a = makeGame(1, 'A', 500), b = makeGame(2, 'B', 500);
  const post = (game, authorId, score, time) => ({
    type: 'review', gameId: game.id, name: game.name, authorId, score, time,
  });
  const perfect = [post(b, 'one', 100, 1), post(b, 'one', 100, 2)];
  assert.equal(recommendGames([a, b], [], perfect)[0].game.id, a.id);
  const enough = [...perfect, ...['two', 'three', 'four', 'five'].map(user => post(b, user, 90, 1))];
  assert.equal(recommendGames([a, b], [], enough)[0].game.id, b.id);
  assert.equal(recommendGames([a, b], [], [post(b, 'self', 100, 1), perfect[0]], 'self')[0].game.id, a.id);
});

test('deduplicates identity and legacy titles and skips excluded entries', () => {
  const already = makeGame(1, 'Old Game', 500);
  const duplicate = makeGame(2, 'Another Game', 500);
  const hack = makeGame(3, 'Space Rom Hack', 500);
  const invalid = makeGame(4, 'igdb:4', 500);
  const browserPromo = makeGame(5, 'Space Memory Game', 500, [], [], { platforms: ['Web browser'] });
  const rows = recommendGames([already, duplicate, duplicate, { ...duplicate, id: 'game-1' },
    hack, invalid, browserPromo], [{ id: 'game-2', name: 'OLD GAME', score: 90 }], []);
  assert.deepEqual(ids(rows), [duplicate.id]);
});

test('diversity gives a similarly ranked game a chance ahead of another sequel', () => {
  const first = makeGame(1, 'Galaxy', 500, ['Shooter'], ['Science Fiction'],
    { franchises: ['Galaxy'], developers: ['Studio A'] });
  const next = makeGame(2, 'Galaxy 2', 500, ['Shooter'], ['Science Fiction'],
    { franchises: ['Galaxy'], developers: ['Studio A'] });
  const other = makeGame(3, 'Velocity', 500, ['Racing'], ['Action'], { developers: ['Studio B'] });
  assert.deepEqual(ids(recommendGames([first, next, other], [], [])), [first.id, other.id, next.id]);
});

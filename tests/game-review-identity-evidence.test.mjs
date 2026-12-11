import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadGameCatalog, mapGameMatches, pp660Register } from '../app/services/catalog.js';
const service = new URL('../app/services/game-reviews.js', import.meta.url);
const mocks = new Map([
  ['./community-feed.js', 'export const publicFeed={path:"activity"}'],
  ['./profiles.js', `export const fs = {
    query: (...args) => args,
    where: (...args) => args,
    orderBy: x => x,
    documentId: () => 'document',
    limit: x => x,
    startAfter: row => row.id,
    getDocsFromServer(query) {
      const ids = query[0][1][2];
      globalThis.mockReviewRequests.push(ids);
      const eligible = globalThis.mockGameReviews.filter(row => ids.includes(row.gameId));
      const after = query.length > 2 ? eligible.findIndex(row => row.id === query[1]) + 1 : 0;
      const docs = eligible.slice(after, after + query.at(-1));
      return { docs, size: docs.length };
    },
  };`],
  ['./review-feeds.js', 'export const activityPost=row=>row'],
  ['./activity-visibility.js', `export async function readActivityAudience(fs, db, author) {
    globalThis.mockAudienceRequests.push(author);
    return globalThis.mockReviewAudiences[author] || {audience:'public'};
  }`],
]);
const runnable = readFileSync(service, 'utf8').replace(/from '([^']+)'/g, (_, dep) =>
  'from ' + JSON.stringify(mocks.has(dep) ? 'data:text/javascript,' + encodeURIComponent(mocks.get(dep)) : new URL(dep, service).href));
const {gameReviewsFor, reviewsForGame, invalidateGameReviews} = await import('data:text/javascript,' + encodeURIComponent(runnable));

test('a verified same-game display alias does not expand achievement review evidence', () => {
  loadGameCatalog();
  const target = mapGameMatches([{id: 111529, name: 'Boomerang Fu', releaseLabel: 'Main Game'}])[0];
  pp660Register(target);
  const owned = [
    { id: 'old-review', gameId:'game-14', name:'Boomerang Fu' },
    { id: 'canonical-review', gameId:'igdb:111529', name:'Boomerang Fu' },
  ];
  const evidence = ['igdb:111529'];
  assert.deepEqual(gameReviewsFor(target, owned, evidence).map(row => row.id), ['old-review','canonical-review']);
  assert.deepEqual(gameReviewsFor(target, owned, evidence, false).map(row => row.id), ['canonical-review']);
  const route = readFileSync(new URL('../app/ui/game-community.js', import.meta.url),'utf8');
  assert.match(route,/evidenceIds, evidencePosts, metadataGame/);
  assert.match(route,/communityReviewAchievementSignal\([^\n]*evidencePosts/);
  assert.match(route,/pp652PermittedFriendReviewsForGame\(game, evidenceIds\)/);
});

test('corrected game-page results include approved reviews without broadening raw evidence or activity', async () => {
  loadGameCatalog();
  invalidateGameReviews();
  const name = 'The Legend of Zelda: Ocarina of Time';
  const original = { id: 'igdb:1029', name };
  const target = { id: 'igdb:405460', name };
  pp660Register(original);
  pp660Register(target);
  const time = Date.parse('2026-12-08T06:35:23.943Z');
  const review = (id, gameId, extra = {}) => Object.freeze({ id, postId: id, gameId, time, type: 'review', authorId: 'author', name, score: 90, ...extra });
  const approval = review('approved-source', 'game-01');
  const later = review('outside-cutoff', 'game-01', { time: time + 1 });
  const originalReview = review('original-review', original.id);
  const targetReview = review('target-review', target.id);
  const privateCopy = review('private-copy', 'game-01', { authorId: 'private-author' });
  const legacyStatus = review('legacy-status', 'game-01', { type: 'status' });
  globalThis.mockGameReviews = [approval, later, originalReview, targetReview, privateCopy, legacyStatus];
  globalThis.mockReviewRequests = [];
  globalThis.mockAudienceRequests = [];
  globalThis.mockReviewAudiences = { 'private-author': { audience: 'private' } };
  const corrected = await reviewsForGame(target, true);
  assert.deepEqual(globalThis.mockReviewRequests, [[target.id, 'game-01']], 'one existing activity query, with a bounded extra ID');
  assert.deepEqual(globalThis.mockAudienceRequests, ['author', 'private-author']);
  assert.deepEqual(corrected.posts, [approval, targetReview]);
  assert.strictEqual(corrected.posts[0], approval, 'raw review object retains the saved and interaction IDs');
  assert.deepEqual(corrected.evidencePosts, [targetReview]);
  assert.deepEqual(corrected.statusPosts, []);
  const baseline = await reviewsForGame(target);
  assert.deepEqual(baseline.posts, [targetReview]);
  assert.deepEqual((await reviewsForGame(original, true)).posts, [originalReview]);

  const owned = [approval, later, originalReview, targetReview].map(({ time, ...row }) => ({ ...row, saved: time }));
  assert.deepEqual(gameReviewsFor(target, owned).map(row => row.id), ['approved-source', 'target-review']);
  assert.deepEqual(gameReviewsFor(target, owned, [target.id], false).map(row => row.id), ['target-review']);
  assert.deepEqual(gameReviewsFor(original, owned).map(row => row.id), ['original-review']);
});

test('simultaneous display and evidence readers reuse each complete page for the same edition', async () => {
  loadGameCatalog();
  invalidateGameReviews();
  const game = {id:'igdb:989898',name:'Fixture Edition'};
  pp660Register(game);
  globalThis.mockReviewRequests = [];
  globalThis.mockAudienceRequests = [];
  globalThis.mockReviewAudiences = {};
  globalThis.mockGameReviews = Array.from({length:160},(_,i)=>({
    id:'review-'+String(i).padStart(3,'0'), postId:'post-'+i, gameId:game.id,
    authorId:'viewer', type:'review', score:80, time:i+100, name:game.name,
  }));
  const [display,evidence] = await Promise.all([reviewsForGame(game,true),reviewsForGame(game)]);
  assert.deepEqual(globalThis.mockReviewRequests, [[game.id,'custom:fixture edition'],[game.id,'custom:fixture edition']]);
  assert.equal(display.posts.length,160);
  assert.equal(evidence.evidencePosts.length,160);
  assert.deepEqual(display.posts,evidence.posts);
  assert.notEqual(display.posts,evidence.posts,'display and evidence projections remain separate');
  invalidateGameReviews();
  await reviewsForGame(game,true);
  assert.equal(globalThis.mockReviewRequests.length,4,'invalidation produces a fresh complete read');
});

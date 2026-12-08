import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadGameCatalog, mapGameMatches, pp660Register } from '../app/services/catalog.js';
const service = new URL('../app/services/game-reviews.js', import.meta.url);
const mocks = new Map([
  ['./community-feed.js', 'export const publicFeed=null'],
  ['./profiles.js', 'export const fs=null'],
  ['./review-feeds.js', 'export const activityPost=()=>null'],
]);
const runnable = readFileSync(service, 'utf8').replace(/from '([^']+)'/g, (_, dep) =>
  'from ' + JSON.stringify(mocks.has(dep) ? 'data:text/javascript,' + encodeURIComponent(mocks.get(dep)) : new URL(dep, service).href));
const {gameReviewsFor} = await import('data:text/javascript,' + encodeURIComponent(runnable));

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
  assert.match(route,/const evidencePosts = all\.filter\(post => eligibleIds\.has\(post\.gameId\)\)/);
  assert.match(route,/communityReviewAchievementSignal\([^\n]*evidencePosts/);
  assert.match(route,/pp652PermittedFriendReviewsForGame\(game, evidenceIds\)/);
});

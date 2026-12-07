import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { canShowProfilePlaying, latestPlaying, sharedProfilePlaying } from '../app/domain/profile-playing.js';

const status = (gameId, action, time, eligible = true, authorId = 'player') => ({
  gameId, action, time, type: 'status', authorId,
  postId: encodeURIComponent(authorId + (eligible ? ':status:shared-v1:' : ':status:') + time + ':' + gameId),
});

test('Currently Playing shows one game keyed by its latest status, preserving exact game editions', () => {
  const posts = [
    status('igdb:1', 'Started playing', 1),
    status('igdb:1', 'Completed', 4),
    status('igdb:2', 'Started playing', 2),
    status('igdb:3', 'Paused playing', 5),
    status('igdb:3', 'Resumed playing', 6),
    status('igdb:4', 'Started playing', 3),
    status('igdb:4', 'Dropped', 7),
    { ...status('igdb:5','',8), status: 'Currently Playing' },
    { ...status('igdb:6','',9), status: 'Recently Completed' },
  ];
  assert.deepEqual(latestPlaying(posts).map(post => post.gameId), ['igdb:5', 'igdb:3', 'igdb:2']);
});

test('Other profiles only include permitted rollout-eligible statuses for the displayed player', () => {
  const posts = [
    status('eligible', 'Started replaying', 6),
    status('historic', 'Started playing', 5, false),
    status('from-other', 'Started playing', 4, true, 'other'),
    status('superseded', 'Resumed playing', 2),
    status('superseded', 'Paused playing', 3, false),
    { ...status('not-status', 'Started playing', 1), type: 'review' },
  ];
  assert.equal(canShowProfilePlaying('public', false), true);
  assert.equal(canShowProfilePlaying('friends', true), true);
  for (const allowed of [
    canShowProfilePlaying('private', true),
    canShowProfilePlaying('friends', false),
    canShowProfilePlaying('public', true, true),
    canShowProfilePlaying('unknown', true),
  ]) assert.deepEqual(sharedProfilePlaying(posts, 'player', allowed), []);
  assert.deepEqual(sharedProfilePlaying(posts, 'player', true).map(post => post.gameId), ['eligible']);
});

test('Horizontal profile shelves keep game links and preserve the existing favorites editor', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const favorites = read('../src/ui/favorites.ts');
  const own = read('../src/ui/profile.ts');
  const publicProfile = read('../src/ui/public-profile.ts');
  const playing = read('../src/ui/profile-playing.ts');
  const css = read('../styles/profile-activity.css');
  assert.match(favorites, /favorites-display-rail/);
  assert.match(favorites, /editing \? gridMarkup\(draft!, true, owner\)/);
  assert.match(favorites, /data-656game="\$\{id\}"/);
  assert.match(playing, /data-656game="\$\{id\}"/);
  assert.match(own, /profileStatus\(\)\}\$\{profileCounters\(\)\}<div class="profilegrid">[\s\S]+favoriteView\(\)\}\$\{ownProfilePlayingShelf\(\)\}/);
  assert.match(own, /\['Reviews', 'Rankings', 'Statistics', 'Playprint', 'Backlog', 'Play Activity', 'Game Shelf'/);
  assert.match(own, /data-section="Settings"[\s\S]+data-64="qr"/);
  assert.match(publicProfile, /data-689photo[\s\S]+statusCard \+ statusLoading \+ statusFailure[\s\S]+data-689section="Reviews"[\s\S]+sharedProfileNavigation\(false\)/);
  assert.match(favorites, /Array.from\(\{ length: favoriteLimit \}/);
  assert.match(favorites, /<span class="favorites-cover favorites-empty" aria-hidden="true"><\/span>/);
  assert.match(favorites, /data-favorite-hold="\$\{owner \? 'edit' : 'view'\}"/);
  assert.match(publicProfile, /fs\.startAfter\(cursor\)/);

  assert.match(publicProfile, /readActivityAudience\(fs, db, state\.id, 'activity'\)[\s\S]+fs\.limit\(statusPreviewLimit\)/);
  assert.match(publicProfile, /sharedProfileNavigation\(false\) \+ favoriteView\(v\.favorites \|\| \[\], false\) \+ playing/);
  assert.match(css, /\.favorites-row\.favorites-display-rail,\s*\.ppProfilePlayingRail \{[^}]*overflow-x: auto/);
});

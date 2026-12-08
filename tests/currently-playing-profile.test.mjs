import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { currentlyPlayingGames } from '../app/domain/currently-playing.js';
import { profilePlayingShelfGames } from '../app/domain/profile-playing-shelf.js';

test('playing shelf uses the most recent state per game across all personal events', () => {
  const playing = (gameId, time) => ({ gameId, time, status: 'Playing' });
  const rows = [
    playing('igdb:edition-1', 1),
    { gameId: 'igdb:edition-1', time: 3, status: 'Completed' },
    playing('igdb:edition-2', 2),
    { gameId: 'replayed', time: 6, action: 'Started replaying' },
    { gameId: 'replayed', time: 4, status: 'Paused' },
    { gameId: 'stopped', time: 8, status: 'Dropped', action: 'Started playing' },
    playing('stopped', 7),
    { gameId: 'legacy', time: 5, status: 'Currently Playing' },
    playing('invalid', NaN),
    playing('', 10),
  ];
  assert.deepEqual(currentlyPlayingGames(rows).map(row => row.gameId), ['replayed', 'legacy', 'igdb:edition-2']);
  assert.equal(rows[0].gameId, 'igdb:edition-1', 'projection does not mutate the activity log');
});

test('playing shelf retains every active edition instead of an arbitrary cap', () => {
  const rows = Array.from({ length: 100 }, (_, i) => ({ gameId: 'igdb:' + (i + 1), time: i, status: 'Playing' }));
  assert.equal(currentlyPlayingGames(rows).length, rows.length);
  assert.equal(currentlyPlayingGames(rows)[0].gameId, 'igdb:100');
});

test('owner shelf sits after Favorites and opens the existing Play Activity route', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const profile = read('../src/ui/profile.ts');
  const shelf = read('../src/ui/currently-playing.ts');
  assert.match(profile, /\$\{profileStatus\(\)\}\$\{profileCounters\(\)\}\$\{sharedProfileNavigation\(true\)\}\$\{favoriteView\(\)\}\$\{currentlyPlayingShelf/);
  assert.match(profile, /querySelector<HTMLButtonElement>\('\.profilegrid \[data-section="Play Activity"\]'\)\?\.click\(\)/);
  assert.match(shelf, /ppProfileShelfRail/);
  assert.match(shelf, /pp64gameTile ppProfilePlayingTile ppProfileShelfItem/);
  assert.equal(shelf.match(/data-currently-playing-open/g)?.length, 2);
  assert.doesNotMatch(shelf, /data-656game/);
});

test('profile navigation shares the agreed order while keeping owner and visitor route keys', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const source = read('../src/ui/profile.ts');
  assert.match(source, /'Reviews', 'Play Activity', 'Rankings', 'Backlog', 'Game Shelf', 'Statistics', 'Playprint'/);
  assert.match(source, /data-section="\$\{item\}".*data-689section="\$\{item\}"/);
  assert.match(source, /item === 'Playprint' \? 'PlayPrint' : item/);
  assert.match(read('../src/ui/public-profile.ts'), /sharedProfileNavigation\(false\)/);
});

test('private owner tombstones hide restored old statuses from local profile activity', () => {
  const profile = readFileSync(new URL('../src/ui/profile.ts', import.meta.url), 'utf8');
  assert.match(profile, /new Set\(readPref<string\[\]>\(deletedStatusKey, \[\]\)\)/);
  assert.match(profile, /\.filter\(event => !deleted\.has\(activityStatusId\(event\)\)\)/);
});

test('visitor shares the bounded preview read and hides cached header and shelf when access changes', () => {
  const profile = readFileSync(new URL('../src/ui/public-profile.ts', import.meta.url), 'utf8');
  assert.match(profile, /const statusVisible = pp689StatusVisible\(s\)/);
  assert.match(profile, /const legacy = statusVisible \? s\.statusPreview/);
  assert.match(profile, /statusVisible \? currentlyPlayingShelf/);
  assert.match(profile, /const statusGuards = s\.statusPage\?\.supersededPlayingIds/);
  assert.match(profile, /const eligible = .*isDeletionAwareStatusPost\(post\) && keepStatus\(post\)/);
  assert.match(profile, /profilePlayingShelfGames\(statusEvents, s\.statusPage\?\.primaryGame, identify, eligible\)/);
  assert.match(profile, /favoriteView\(v\.favorites \|\| \[\], false\) \+ playingShelf/);
  assert.match(profile, /\.profilegrid \[data-689section="Play Activity"\]/);
});

test('profile shelf puts verified Primary and other active runs before recurring games without pinning recurring games', () => {
  const rows = [
    {id:'regular', gameId:'a', time:9, status:'Playing Regularly'},
    {id:'fresh', gameId:'b', time:5, status:'Playing'},
    {id:'primary', gameId:'c', time:2, status:'Playing'},
    {id:'regular2', gameId:'d', time:6, action:'Playing regularly'},
    {id:'ended', gameId:'e', time:8, status:'Dropped'},
    {id:'older', gameId:'e', time:7, status:'Playing Regularly'},
    {id:'blocked', gameId:'f', time:7, status:'Playing Regularly'},
    {id:'blocked-older', gameId:'f', time:4, status:'Playing'},
  ];
  const identify = row => row.id;
  const eligible = row => row.id !== 'blocked';
  assert.deepEqual(profilePlayingShelfGames(rows, {gameId:'c',eventId:'primary'}, identify, eligible).map(identify),
    ['primary','fresh','regular','regular2']);
  assert.deepEqual(profilePlayingShelfGames(rows, {gameId:'a',eventId:'regular'}, identify, eligible).map(identify),
    ['fresh','primary','regular','regular2']);
  assert.deepEqual(currentlyPlayingGames(rows).map(identify), ['fresh','primary']);
});

test('shelf tiles keep the existing play-activity route and present the real status icon', () => {
  const render = readFileSync(new URL('../src/ui/currently-playing.ts', import.meta.url), 'utf8');
  assert.match(render, /isPlayingRegularlyStatus\(item\) \? 'Playing Regularly' : 'Playing'/);
  assert.match(render, /pp64mark\(status\)/);
  assert.match(render, /View Play Activity for \$\{esc\(name\)\}, \$\{status\}/);
});

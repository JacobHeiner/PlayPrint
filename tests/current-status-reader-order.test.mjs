import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { latestActivityByGame } from '../app/domain/currently-playing.js';
import { keepOwnerCurrentStatus, keepSharedCurrentStatus } from '../app/services/current-status-policy.js';

const uid = 'other-player';
const gameId = 'igdb:2';
const make = (id, status, time) => ({
  id: 'status:v7-delete-aware:' + id,
  postId: encodeURIComponent(uid + ':status:v7-delete-aware:' + id),
  gameId, status, time, authorId: uid, type: 'status',
});
const playing = make('playing', 'Playing', 10);
const paused = make('paused', 'Paused', 10);
const older = make('older', 'Playing', 1);
const guards = new Set([playing.id]);
const canonical = id => id;
const source = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('owner profile gives a tied pause precedence and keeps a superseded latest row from exposing older Playing', () => {
  const code = source('../app/ui/profile.js');
  const start = code.indexOf('export function pp64current('), end = code.indexOf('export function pp64meta(', start);
  assert.ok(start >= 0 && end > start);
  const current = new Function('deps', `
    const { pp64events, latestActivityByGame, catalogCanonicalId, ownerPlayingGuards, keepOwnerCurrentStatus } = deps;
    ${code.slice(start, end).replaceAll('export function', 'function')}
    return pp64currentDisplay;
  `);
  const render = rows => current({ pp64events: () => rows, latestActivityByGame, catalogCanonicalId: canonical,
    ownerPlayingGuards: () => guards, keepOwnerCurrentStatus })();
  assert.deepEqual(render([playing, paused, older]), [paused]);
  const preloaded = current({ pp64events: () => { throw Error('must reuse supplied activity'); },
    latestActivityByGame, catalogCanonicalId: canonical,
    ownerPlayingGuards: () => guards, keepOwnerCurrentStatus });
  assert.deepEqual(preloaded([playing, paused, older]), [paused]);
  assert.deepEqual(render([older, playing]), []);
});

test('public My Games keeps a tied pause instead of exposing the older or superseded Playing game', () => {
  const code = source('../app/ui/activity.js');
  const start = code.indexOf('function pp64libraryStatus('), end = code.indexOf('export function pp64gameHistory(', start);
  assert.ok(start >= 0 && end > start);
  const render = new Function('deps', `
    const { latestActivityByGame, catalogCanonicalId, keepSharedCurrentStatus, pp64ExpandedGameCategories,
      v6game, session, pp64word, pp64mark, pp64svg, v6cover, esc, gameTitle } = deps;
    ${code.slice(start, end).replaceAll('export function', 'function')}
    return pp64renderGameLibrary;
  `)({ latestActivityByGame, catalogCanonicalId: canonical, keepSharedCurrentStatus,
    pp64ExpandedGameCategories: new Set(), v6game: () => ({ name: 'Game' }), session: {},
    pp64word: row => row.status, pp64mark: () => '', pp64svg: () => '', v6cover: () => '',
    esc: String, gameTitle: () => 'Game' });
  const tied = render([playing, paused, older], 'public:' + uid, false, guards);
  assert.match(tied, /<span>Paused<\/span>/);
  assert.doesNotMatch(tied, /<span>Currently Playing<\/span>/);
  const guarded = render([older, playing], 'public:' + uid, false, guards);
  assert.match(guarded, /No tracked games yet/);
});

test('public Backlog status badge does not revive a guarded latest Playing row', () => {
  const code = source('../app/ui/public-profile.js');
  const start = code.indexOf('function pp689LatestStatusByGame('), end = code.indexOf('function pp689GameGrid(', start);
  assert.ok(start >= 0 && end > start);
  const select = new Function('deps', `
    const { latestActivityByGame, catalogCanonicalId, keepSharedCurrentStatus, pp689Status } = deps;
    ${code.slice(start, end)}
    return pp689LatestStatusByGame;
  `)({ latestActivityByGame, catalogCanonicalId: canonical, keepSharedCurrentStatus, pp689Status: row => row.status });
  assert.equal(select([playing, paused, older], guards).get(gameId)?.status, 'Paused');
  assert.equal(select([playing, older], guards).size, 0);
});

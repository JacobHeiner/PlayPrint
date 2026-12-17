import assert from 'node:assert/strict';
import test from 'node:test';
import {
  friendsArePlayingBatch, friendsArePlayingCandidates, rankFriendsPlaying, FriendsArePlayingPages, shouldScanFriendsPlaying,
} from '../app/services/friends-are-playing.js';

function status(authorId, gameId, eventId, time, state, eligible = true) {
  const id = eligible ? 'status:v7-delete-aware:' + eventId : 'status:' + eventId;
  return { authorId, gameId, gameName: gameId, type: 'status', postId: encodeURIComponent(authorId + ':' + id), time, status: state };
}

function fixture(pages, following, mutual = following) {
  const reads = [], profiles = [];
  const sources = {
    canView: (uid, audience) => following.has(uid) && (audience === 'public' || mutual.has(uid)),
    async readPage(uid, canView, previous) {
      const page = pages.get(uid)?.[previous ? previous.ordinal + 1 : 0];
      if (!page || !canView(page.audience)) return null;
      reads.push({ uid, audience: page.audience, from: previous?.ordinal });
      return page;
    },
    async readProfile(uid) {
      profiles.push(uid);
      return { displayName: 'Friend ' + uid };
    },
  };
  return { reads, profiles, sources };
}
const page = (rows, options = {}) => ({ audience: 'public', ordinal: 0, more: false, rows, ...options });

test('Home groups one tile per exact game and keeps every permitted player, not every matching title', async () => {
  const following = new Set(['public-only','mutual','no-archive-access','no-current']);
  const mutual = new Set(['mutual','no-current']);
  const a = 'igdb:100', b = 'igdb:101';
  const playing = status('public-only', a, 'confirmed', 10, 'Playing');
  const data = new Map([
    ['public-only', [page([playing, { ...status('public-only', b, 'edition', 19, 'Playing'), gameName: a }], {
      primaryGame: { gameId: a, eventId: 'status:v7-delete-aware:confirmed' },
    })]],
    ['mutual', [page([
      status('mutual', a, 'same-game', 12, 'Playing'),
      status('mutual', 'stale-after-pause', 'old', 8, 'Playing'),
      status('mutual', 'stale-after-pause', 'paused', 9, 'Paused'),
      status('mutual', 'legacy-only', 'legacy', 15, 'Playing', false),
      status('mutual', 'newer-legacy', 'newer-legacy-old', 16, 'Playing'),
      status('mutual', 'newer-legacy', 'newer-legacy-new', 17, 'Playing', false),
      status('mutual', 'same-time-conflict', 'conflict-a', 18, 'Playing'),
      status('mutual', 'same-time-conflict', 'conflict-b', 18, 'Completed'),
      status('stranger', 'incorrect-author', 'stranger', 51, 'Playing'),
    ], { audience: 'friends', primaryGame: { gameId: 'stale-after-pause', eventId: 'status:v7-delete-aware:old' } })]],
    ['no-archive-access', [page([status('no-archive-access', 'protected', 'nope', 21, 'Playing')], { audience: 'friends' })]],
    ['no-current', [page([status('no-current', 'completed', 'finished', 22, 'Completed')])]],
  ]);
  const f = fixture(data, following, mutual);
  const pages = new FriendsArePlayingPages([...following], f.sources);
  await pages.next();
  assert.deepEqual(pages.visible().map(tile => [tile.gameId, tile.primary, tile.players.map(p => p.uid)]), [
    [a,true,['public-only','mutual']], [b,false,['public-only']],
  ]);
  assert.deepEqual(f.profiles.sort(), ['mutual','public-only']);
  assert.ok(!f.reads.some(read => read.uid === 'no-archive-access'));
  mutual.delete('mutual');
  assert.deepEqual(pages.visible()[0].players.map(p => p.uid), ['public-only'], 'drop revoked friend immediately');
  following.delete('public-only');
  assert.deepEqual(pages.visible(), [], 'no previous viewer or non-followed data remains');
});

test('explicit next reads are bounded but do not cap followed people or per-person histories', async () => {
  const all = Array.from({length: 11}, (_, i) => 'friend-' + i);
  const candidates = friendsArePlayingCandidates([...all, all[0]], [all[9],all[9],'not-followed']);
  assert.equal(candidates.length, all.length);
  assert.equal(candidates[0], all[9]);
  assert.ok(!candidates.includes('not-followed'));
  const data = new Map(all.map(uid => [uid, [
    page([status(uid, 'first-' + uid, 'first', 40,'Playing')], { more: true }),
    page([
      status(uid, 'first-' + uid, 'first', 40,'Playing'),
      status(uid, 'another-' + uid, 'second', 20,'Playing'),
    ], { ordinal: 1 }),
  ]]));
  const f = fixture(data, new Set(all));
  const pages = new FriendsArePlayingPages(candidates, f.sources);
  const initial = pages.next();
  assert.equal(pages.next(), initial, 'coalesce duplicate requests');
  await initial;
  assert.equal(f.reads.length, friendsArePlayingBatch);
  assert.equal(pages.visible().length, friendsArePlayingBatch);
  while (pages.more) {
    const before = f.reads.length;
    await pages.next();
    assert.ok(f.reads.length - before <= friendsArePlayingBatch);
  }
  assert.equal(pages.visible().length, all.length * 2);
  assert.equal(f.reads.length, all.length * 2);
  assert.ok(f.reads.slice(0, all.length).every(read => read.from === undefined), 'visit unqueried friends before cursor continuations');
});

test('query failure on next page clears the affected friend and never substitutes cached rows', async () => {
  const following = new Set(['until-revoked']);
  const f = fixture(new Map([
    ['until-revoked',[page([status('until-revoked','game','first',1,'Playing')], {more:true})]],
  ]), following);
  const originals = f.sources.readPage;
  f.sources.readPage = async (uid, audience, prior) => {
    if (prior) throw { code: 'permission-denied' };
    return originals(uid, audience, prior);
  };
  const pages = new FriendsArePlayingPages([...following], f.sources);
  await pages.next();
  assert.equal(pages.visible().length, 1);
  await pages.next();
  assert.deepEqual(pages.visible(), []);
});

test('empty initial packet automatically advances to later friends and older cursors, without a button', async () => {
  const follow = ['idle-a', 'idle-b', 'idle-c', 'first-empty-history', 'later-playing'];
  const data = new Map([
    ...follow.slice(0, 3).map(uid => [uid, [page([])]]),
    ['first-empty-history', [
      page([status('first-empty-history', 'completed', 'stop', 9, 'Completed')], { more: true }),
      page([status('first-empty-history', 'completed', 'stop', 9, 'Completed'),
        status('first-empty-history', 'igdb:22', 'still-playing', 3, 'Playing')], { ordinal: 1 }),
    ]],
    ['later-playing', [page([status('later-playing', 'igdb:19', 'late', 15, 'Playing')])]],
  ]);
  const f = fixture(data, new Set(follow));
  const pages = new FriendsArePlayingPages(follow, f.sources);
  await pages.next();
  assert.deepEqual(pages.visible(), []);
  assert.equal(shouldScanFriendsPlaying(pages.more, null), true);
  await pages.next();
  assert.deepEqual(pages.visible().map(x => x.gameId), ['igdb:19', 'igdb:22']);
  assert.equal(shouldScanFriendsPlaying(pages.more, null), false);
});

test('lazy scan fills the horizontal peek and waits for scrolling before scanning farther', () => {
  assert.equal(shouldScanFriendsPlaying(true, { viewport: 360, width: 360, offset: 0 }), true);
  assert.equal(shouldScanFriendsPlaying(true, { viewport: 360, width: 800, offset: 0 }), false);
  assert.equal(shouldScanFriendsPlaying(true, { viewport: 360, width: 800, offset: 405 }), true);
  assert.equal(shouldScanFriendsPlaying(false, { viewport: 360, width: 360, offset: 0 }), false);
});

test('fresh deletion-aware playing variants qualify, but explicit non-playing and unsafe legacy do not', async () => {
  const uid = 'friend-normalized';
  const detected = status(uid, 'igdb:101', 'fresh', 8, '  currently   PLAYING ');
  const stopped = status(uid, 'igdb:102', 'stop', 9, '  PAUSED  ');
  const actionOnly = status(uid, 'igdb:103', 'resume', 7);
  const legacy = status(uid, 'igdb:104', 'unverified', 6, ' playing ', false);
  const f = fixture(new Map([[uid,[page([
    { ...detected, action: 'Paused playing' },
    { ...stopped, action: 'Started playing' },
    { ...actionOnly, action: ' ReSuMed  pLaYinG ' },
    legacy,
  ])]]]), new Set([uid]));
  const pages = new FriendsArePlayingPages([uid], f.sources);
  await pages.next();
  assert.deepEqual(pages.visible().map(row => row.gameId), ['igdb:101','igdb:103']);
  assert.equal(pages.hasUnverifiedPlaying, true);
  assert.equal(pages.hasFailures, false);
});

test('a timed-out status read settles, aborts follow-up work and retries only the failed author', async () => {
  const calls = [];
  const following = new Set(['late','empty','private']);
  let hanging = true;
  const source = {
    canView: uid => following.has(uid),
    async readPage(uid, _, previous, signal) {
      calls.push({ uid, previous, signal });
      if (uid === 'private') return null;
      if (uid === 'empty') return page([]);
      if (hanging) return new Promise(() => {});
      return page([status(uid, 'igdb:801','fresh',10,'Playing')]);
    },
    readProfile: async () => new Promise(() => {}),
  };
  const pages = new FriendsArePlayingPages([...following], source, 10, 10);
  await pages.next();
  assert.equal(pages.more, false);
  assert.equal(pages.hasFailures, true);
  assert.equal(calls[0].signal.aborted, true);
  assert.deepEqual(pages.visible(), []);
  hanging = false;
  pages.retryFailed();
  pages.retryFailed();
  const attempt = pages.next();
  assert.equal(attempt, pages.next());
  await attempt;
  assert.equal(pages.hasFailures, false);
  assert.deepEqual(calls.map(x => [x.uid,x.previous]), [
    ['late',undefined],['empty',undefined],['private',undefined],['late',undefined],
  ]);
  assert.deepEqual(pages.visible().map(row => row.gameId), ['igdb:801']);
});

test('manual retry after a failed continuation reads fresh and cannot restore earlier cached posts', async () => {
  const uid = 'deleted-during-retry';
  const f = fixture(new Map(), new Set([uid]));
  const cached = status(uid,'igdb:60','initial',10,'Playing');
  let count=0;
  f.sources.readPage = async (_uid,_canView,previous) => {
    if (++count === 1) return page([cached], {more:true});
    if (count === 2) {
      assert.ok(previous);
      throw {code:'unavailable'};
    }
    assert.equal(previous,undefined);
    return page([]);
  };
  const pages = new FriendsArePlayingPages([uid], f.sources);
  await pages.next();
  assert.equal(pages.visible().length,1);
  await pages.next();
  assert.equal(pages.hasFailures,true);
  assert.deepEqual(pages.visible(),[]);
  pages.retryFailed();
  await pages.next();
  assert.equal(pages.hasFailures,false);
  assert.deepEqual(pages.visible(),[]);
});

test('verified aliases share a tile and the newer alias state supersedes older playing', async () => {
  const { loadGameCatalog, mapGameMatches, pp660Register } = await import('../app/services/catalog.js');
  loadGameCatalog();
  for (const game of mapGameMatches([{ id: 111529, name: 'Boomerang Fu', releaseLabel: 'Main Game' }])) pp660Register(game);
  const row = (uid, id, time, state) => ({
    ...status(uid, id, String(time), time, state), name: 'Boomerang Fu',
  });
  const playback = new Map([
    ['alex', [page([row('alex','game-14',4,'Playing')])]],
    ['blair', [page([row('blair','igdb:111529',5,'Playing')])]],
    ['casey', [page([row('casey','game-14',4,'Playing'), row('casey','igdb:111529',6,'Paused')])]],
  ]);
  const f = fixture(playback, new Set(playback.keys()));
  const playing = new FriendsArePlayingPages([...playback.keys()],f.sources);
  await playing.next();
  assert.deepEqual(playing.visible().map(tile => [tile.gameId,tile.players.map(p=>p.uid)]),
    [['igdb:111529',['blair','alex']]]);
});


test('a suppressed current candidate cannot expose any older Playing or primary badge, but a fresh status can', async () => {
  const uid = 'other-account';
  const game = 'igdb:404';
  const oldest = status(uid, game, 'oldest', 1, 'Playing');
  const latest = status(uid, game, 'latest', 2, 'Playing');
  const fresh = status(uid, game, 'fresh', 10, 'Playing');
  const unrelated = status(uid, 'igdb:414', 'other-game', 3, 'Playing');
  const options = { supersededPlayingIds: new Set(['status:v7-delete-aware:latest']),
    primaryGame: {gameId: game, eventId: 'status:v7-delete-aware:latest'} };
  const rows = [oldest, latest, unrelated];
  const f = fixture(new Map([[uid, [page(rows, options)]]]), new Set([uid]));
  const guarded = new FriendsArePlayingPages([uid], f.sources);
  await guarded.next();
  assert.deepEqual(guarded.visible().map(row => [row.gameId, row.primary]), [['igdb:414', false]]);
  const next = fixture(new Map([[uid, [page([...rows, fresh], options)]]]), new Set([uid]));
  const restored = new FriendsArePlayingPages([uid], next.sources);
  await restored.next();
  assert.deepEqual(restored.visible().map(row => [row.gameId, row.primary]), [[game, false], ['igdb:414', false]]);
});

test('regularly played games appear after active games, with one mixed game tile and intact audience checks', async () => {
  const following = new Set(['recurring','current','friend-only','former']);
  const mutual = new Set(['recurring','current','former']);
  const data = new Map([
    ['recurring',[page([
      status('recurring','igdb:200','regular',80,'Playing Regularly'),
      {...status('recurring','igdb:100','same-edition',90,undefined),action:'Playing regularly'},
      status('recurring','igdb:300','unsafe-legacy',95,'Playing Regularly',false),
    ])]],
    ['current',[page([
      status('current','igdb:101','primary',10,'Playing'),
      status('current','igdb:100','playing',11,'Playing'),
    ], {primaryGame:{gameId:'igdb:101',eventId:'status:v7-delete-aware:primary'}})]],
    ['friend-only',[page([status('friend-only','igdb:401','restricted',110,'Playing Regularly')],{audience:'friends'})]],
    ['former',[page([
      status('former','igdb:402','was-playing',8,'Playing'),
      status('former','igdb:402','done',90,'Completed'),
    ])]],
  ]);
  const pages=new FriendsArePlayingPages([...following],fixture(data,following,mutual).sources);
  await pages.next();
  assert.deepEqual(pages.visible().map(tile=>[tile.gameId,Boolean(tile.regularly)]),[
    ['igdb:101',false], ['igdb:100',false], ['igdb:200',true],
  ]);
  assert.deepEqual(pages.visible()[1].players.map(p=>[p.uid,Boolean(p.regularly)]),[['current',false],['recurring',true]]);
  assert.equal(pages.visible()[1].time,11,'recurring play cannot inflate active-game priority');
  assert.equal(pages.visible()[2].primary,false);
  following.delete('recurring');
  assert.deepEqual(pages.visible().map(tile=>tile.gameId),['igdb:101','igdb:100']);
});

test('deleting a newer entry must not revive an older recurring shelf tile', async () => {
  const { statusDeletionGuards } = await import('../app/services/activity-sync.js');
  const regular = { id:'status:v7-delete-aware:regular', gameId:'igdb:404', time:10, status:'Playing Regularly' };
  const complete = { id:'status:v7-delete-aware:done', gameId:'igdb:404', time:20, status:'Completed' };
  const guards = new Set(statusDeletionGuards([regular,complete],new Set([complete.id]),row=>row.id,id=>id));
  assert.deepEqual([...guards], [regular.id]);
  const following=new Set(['viewer']);
  const pages=new FriendsArePlayingPages(['viewer'],fixture(new Map([['viewer',[page([
    status('viewer','igdb:404','regular',10,'Playing Regularly'),
  ],{supersededPlayingIds:guards})]]]),following).sources);
  await pages.next();
  assert.deepEqual(pages.visible(),[]);
});

test('shared games lead, then single-friend games diversify before extras', () => {
  const tile = (gameId, time, ...uids) => ({ gameId, time, players: uids.map(uid => ({uid, time})) });
  const ordered = rankFriendsPlaying([
    tile('popular', 1, 'a', 'b', 'c', 'd'), tile('less-shared', 8, 'a', 'b'),
    tile('loud-1', 15, 'a'), tile('loud-2', 11, 'a'), tile('quiet-1', 7, 'e'), tile('quiet-2', 3, 'f'),
    tile('quiet-3', 4, 'e'),
  ]);
  assert.deepEqual(ordered.map(g => g.gameId), ['popular','less-shared','quiet-1','quiet-2','loud-1','loud-2','quiet-3']);
});

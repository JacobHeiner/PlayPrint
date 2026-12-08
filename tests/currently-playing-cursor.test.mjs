import assert from 'node:assert/strict';
import test from 'node:test';
import { currentlyPlayingGames } from '../app/domain/currently-playing.js';
import { isDeletionAwareStatusPost } from '../app/services/activity-sync.js';
import { loadProfileStatusPage, profileStatusPageSize } from '../app/services/currently-playing-cursor.js';

const uid = 'member-1';
const status = (id, gameId, time, action, trusted = true, authorId = uid) => ({
  id: encodeURIComponent(authorId + ':status:' + (trusted ? 'v7-delete-aware:' : '') + id),
  gameId, time, action, authorId, type: 'status',
});

function fixture(publicRows, archiveRows = [], visibility = ['public'], guards = []) {
  const reads = [];
  let checks = 0;
  const scoped = 'apps/playprint/profileSections/member-1/sections/activity';
  const fs = {
    doc: (_db, ...parts) => parts.join('/'),
    collection: (ref, name) => ref + '/' + name,
    where: (...args) => ['where', ...args],
    orderBy: (...args) => ['order', ...args],
    startAfter: doc => ['after', doc.id],
    limit: size => ['limit', size],
    query: (path, ...filters) => ({ path, filters }),
    getDocFromServer: async path => {
      assert.equal(path, scoped);
      const audience = visibility[Math.min(checks++, visibility.length - 1)];
      if (audience === 'denied') throw { code: 'permission-denied' };
      return { data: () => ({ audience: audience === 'moving' ? 'public' : audience, content: { moving: audience === 'moving', supersededPlayingIds: guards[Math.min(checks - 1, guards.length - 1)] } }) };
    },
    getDocsFromServer: async ({path, filters}) => {
      reads.push({ path, filters });
      let rows = [...(path === 'public' ? publicRows : archiveRows)].sort((a,b) => b.time-a.time);
      for (const [op, key] of filters) {
        if (op === 'after') rows = rows.slice(rows.findIndex(row => row.id === key) + 1);
        if (op === 'limit') rows = rows.slice(0, key);
      }
      return { size: rows.length, docs: rows.map(row => ({ id: row.id, data: () => row })) };
    },
  };
  return { fs, reads };
}

test('authorized public paging has bounded requests but no total cap', async () => {
  const rows = Array.from({ length: 75 }, (_, i) => status(i, 'game-' + i, i, 'Started playing'));
  const {fs, reads} = fixture(rows);
  let result = await loadProfileStatusPage(fs, {}, 'public', uid, a => a === 'public');
  assert.equal(result.rows.length, profileStatusPageSize);
  while (result.more) result = await loadProfileStatusPage(fs, {}, 'public', uid, a => a === 'public', result);
  assert.equal(result.rows.length, rows.length);
  assert.equal(reads.length, 4);
  assert.ok(reads.every(r => r.filters.some(f => f[0] === 'limit' && f[1] === profileStatusPageSize)));
  assert.ok(reads[1].filters.some(f => f[0] === 'after'));
});

test('mutable/restricted audience never paints a public or archive fallback', async () => {
  const sample = status(1, 'game', 10, 'Started playing');
  for (const audience of ['private', 'friends', 'moving', 'denied']) {
    const {fs, reads} = fixture([sample], [sample], [audience]);
    assert.equal(await loadProfileStatusPage(fs, {}, 'public', uid, a => a === 'public'), null);
    assert.equal(reads.length, 0);
  }
  const {fs, reads} = fixture([sample], [], ['public', 'private']);
  assert.equal(await loadProfileStatusPage(fs, {}, 'public', uid, () => true), null);
  assert.equal(reads.length, 1);
});

test('friends-only shelf queries only the authorized archive and an unverified latest event suppresses older Playing', async () => {
  const rows = [
    status(1,'retired',10,'Started playing'),
    status(2,'retired',12,'Completed',false),
    status(3,'eligible',9,'Resumed playing'),
    status(4,'legacy-only',8,'Started playing',false),
    status(5,'wrong-author',7,'Started playing',true,'other'),
  ];
  const {fs, reads} = fixture([], rows, ['friends']);
  const result = await loadProfileStatusPage(fs, {}, 'public', uid, () => true);
  assert.equal(reads[0].path, 'apps/playprint/profileSections/member-1/sections/activity/posts');
  assert.ok(!result.rows.some(post => post.authorId === 'other'));
  assert.deepEqual(currentlyPlayingGames(result.rows, isDeletionAwareStatusPost).map(post => post.gameId), ['eligible']);
});

test('an audience change discards the old cache and restarts from the permitted source', async () => {
  const publicPost = status(1, 'old-public-copy', 10, 'Started playing');
  const privatePost = status(2, 'fresh-friends-copy', 11, 'Started playing');
  const {fs, reads} = fixture([publicPost], [privatePost], ['public', 'public', 'friends', 'friends']);
  const initial = await loadProfileStatusPage(fs, {}, 'public', uid, () => true);
  const result = await loadProfileStatusPage(fs, {}, 'public', uid, () => true, initial);
  assert.equal(result.audience, 'friends');
  assert.deepEqual(result.rows.map(post => post.gameId), ['fresh-friends-copy']);
  assert.ok(reads[1].filters.every(([op]) => op !== 'after'));
});

test('transport failures are not mistaken for genuine empty/privacy and abort prevents follow-up reads', async () => {
  const failure = { code: 'unavailable' };
  const first = fixture([]);
  first.fs.getDocsFromServer = async () => { throw failure; };
  await assert.rejects(loadProfileStatusPage(first.fs, {}, 'public', uid, () => true), error => error === failure);

  const second = fixture([]);
  const controller = new AbortController();
  let reads = 0;
  second.fs.getDocsFromServer = async () => {
    reads++;
    controller.abort();
    return {docs:[],size:0};
  };
  let settings = 0;
  const readSettings = second.fs.getDocFromServer;
  second.fs.getDocFromServer = path => { settings++; return readSettings(path); };
  await assert.rejects(loadProfileStatusPage(second.fs, {}, 'public', uid, () => true, undefined, controller.signal), {name:'AbortError'});
  assert.equal(reads,1);
  assert.equal(settings,1,'no second settings read after the budget expires');
});


test('the last authorized audience snapshot carries the guard while keeping its historical status available', async () => {
  const old = status('older', 'game', 6, 'Started playing');
  const encoded = 'status:v7-delete-aware:older';
  const {fs} = fixture([old], [], ['public', 'public'], [[], [encoded]]);
  const result = await loadProfileStatusPage(fs, {}, 'public', uid, a => a === 'public');
  assert.deepEqual(result.rows.map(post => post.postId), [old.id]);
  assert.deepEqual([...result.supersededPlayingIds], [encoded]);
});

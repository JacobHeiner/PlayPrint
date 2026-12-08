import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activityStatusId, applyActivityChange, createDeletionAwareStatusId, isDeletionAwareStatusPost,
  omitDeletedActivityStatuses, removePublishedStatus, savedActivityStatusId, syncedPlayingGuards,
} from '../app/services/activity-sync.js';

const author = 'player-one';
const id = createDeletionAwareStatusId();
const other = { id: 'status:another', gameId: 'game-b', time: 2 };
const events = [{ id, gameId: 'game-a', time: 1 }, other];
const asPostId = (who, key) => encodeURIComponent(who + ':' + key);
const published = { type: 'status', authorId: author };
const intent = 'owner/delete-status';
const source = 'owner/statuses';
const publicCopy = asPostId(author, id);
const archivedCopy = 'protected/' + publicCopy;
const request = {
  authorId: author, id, intent, events: source, publicCopy,
  protected: { settings: 'visibility', copy: archivedCopy },
  identify: entry => savedActivityStatusId(entry, ({ name }) => 'catalog:' + name),
  timestamp: () => 'server time',
};

function fixture({ approved = true, settings = {}, publicRow = published, archiveRow = undefined } = {}) {
  const data = new Map([
    [intent, { value: JSON.stringify(approved ? [id] : []) }],
    [source, { value: JSON.stringify(events), updatedAt: 'old' }],
    ['visibility', settings], [publicCopy, publicRow], [archivedCopy, archiveRow],
  ]);
  const writes = [];
  let wrote = false;
  return {
    data, writes,
    tx: {
      async get(path) {
        assert.equal(wrote, false, 'all reads precede writes');
        return { data: () => data.get(path), exists: () => data.get(path) !== undefined };
      },
      set(path, value) { wrote = true; writes.push(['set', path, value]); data.set(path, value); },
      update(path, value) { wrote = true; writes.push(['update', path, value]); data.set(path, { ...data.get(path), ...value }); },
      delete(path) { wrote = true; writes.push(['delete', path]); data.delete(path); },
    },
  };
}

test('visitor cutover uses a new status ID for the exact author, without renaming legacy events', () => {
  assert.notEqual(createDeletionAwareStatusId(), id);
  const row = { ...published, postId: publicCopy };
  assert.equal(isDeletionAwareStatusPost(row), true);
  assert.equal(isDeletionAwareStatusPost({ ...row, authorId: 'player-two' }), false);
  assert.equal(isDeletionAwareStatusPost({ ...row, type: 'review' }), false);
  assert.equal(isDeletionAwareStatusPost({ ...row, postId: asPostId(author, 'status:old') }), false);
  assert.equal(isDeletionAwareStatusPost({ ...row, postId: asPostId(author, 'status:shared-v1:reverted') }), false);
  assert.equal(activityStatusId({ gameId: 'game-a', time: 1 }), 'status:game-a:1');
});

test('a confirmed explicit deletion atomically removes just the owner status and its copies', async () => {
  const f = fixture({ archiveRow: published });
  assert.equal(await removePublishedStatus(f.tx, request), true);
  assert.deepEqual(f.writes, [
    ['set', source, { value: JSON.stringify([other]), updatedAt: 'server time' }],
    ['delete', publicCopy], ['delete', archivedCopy],
  ]);
});

test('no delete before owner confirmation sync; deletion waits while activity changes audience', async () => {
  for (const options of [{ approved: false }, { settings: { content: { moving: true } } }]) {
    const f = fixture(options);
    assert.equal(await removePublishedStatus(f.tx, request), false);
    assert.deepEqual(f.writes, []);
  }
});

test('a stale event publisher cannot recreate a status after its tombstone reaches cloud', async () => {
  const f = fixture();
  assert.equal(await applyActivityChange(f.tx, {
    post: publicCopy, source, expectedSource: JSON.stringify(events),
    statusGuard: { id, tombstones: intent }, payload: published,
  }), false);
  assert.deepEqual(f.writes, []);
});

test('a missing legacy choice cannot strip the stored choice, but an explicit edit changes only the same row', async () => {
  for (const [incoming, expected] of [[undefined, false], [true, true]]) {
    const f = fixture({ approved: false, publicRow: { ...published, feedShared: false, note: 'Old' } });
    const payload = { ...published, note: 'Edited', ...(incoming === undefined ? {} : { feedShared: incoming }) };
    assert.equal(await applyActivityChange(f.tx, {
      post: publicCopy, source, expectedSource: JSON.stringify(events),
      statusGuard: { id, tombstones: intent }, payload,
    }), true);
    assert.deepEqual(f.writes, [['set', publicCopy, { ...published, note: 'Edited', feedShared: expected }]]);
    assert.equal(f.data.get(source).value, JSON.stringify(events));
  }
});

test('delete has no effect on a review or a differently owned row and is safe to retry', async () => {
  const f = fixture({ publicRow: published, archiveRow: { type: 'review', authorId: author } });
  f.data.set(source, { value: JSON.stringify([other]) });
  f.data.delete(publicCopy);
  assert.equal(await removePublishedStatus(f.tx, request), true);
  assert.deepEqual(f.writes, []);
  const mismatch = fixture({ publicRow: { type: 'status', authorId: 'player-two' } });
  assert.equal(await removePublishedStatus(mismatch.tx, request), true);
  assert.equal(mismatch.writes.some(([kind]) => kind === 'delete'), false);
});

test('stale preference writes omit only confirmed deleted rows, including a matching ID-less legacy event', () => {
  const legacy = { name: 'Legacy Game', time: 77, note: 'exact deleted row' };
  const keptLegacy = { ...legacy, time: 79 };
  const raw = JSON.stringify([...events, legacy, keptLegacy]);
  const identify = entry => savedActivityStatusId(entry, row => 'catalog:' + row.name);
  const removed = new Set([id, 'status:catalog:Legacy Game:77']);
  assert.equal(omitDeletedActivityStatuses(raw, removed, identify), JSON.stringify([other, keptLegacy]));
  assert.equal(omitDeletedActivityStatuses(raw, new Set(['unrelated']), identify), raw);
});

test('deleting a newer status hides prior Playing across verified aliases and preserves the Journal and unrelated Primary Game', async () => {
  const old = { id: createDeletionAwareStatusId(), gameId: 'game-a-old', time: 1, status: 'Playing', note: 'old journal entry' };
  const active = { id: createDeletionAwareStatusId(), gameId: 'other', time: 4, status: 'Playing' };
  const latest = { id, gameId: 'game-a', time: 3, status: 'Paused', note: 'deleted text' };
  const primaryGame = { gameId: active.gameId, eventId: active.id };
  const f = fixture({ settings: { audience: 'friends', content: { primaryGame, keep: true } },
    publicRow: { ...published, ...latest } });
  f.data.set(source, { value: JSON.stringify([old, active, latest]) });
  const exact = key => key === 'game-a-old' ? 'game-a' : key;
  assert.equal(await removePublishedStatus(f.tx, { ...request, canonical: exact }), true);
  assert.deepEqual(f.data.get('visibility'), {
    audience: 'friends', content: { primaryGame, keep: true, supersededPlayingIds: [old.id] },
  });
  assert.deepEqual(JSON.parse(f.data.get(source).value), [old, active]);
  assert.equal(f.data.has(publicCopy), false);
  // If cloud history was cleaned by an older client before publication, the exact
  // owned copy is still a boundary; a subsequent fresh Playing is never hidden.
  const replay = { ...old, id: createDeletionAwareStatusId(), time: 5 };
  const next = fixture({ publicRow: { ...published, ...latest } });
  next.data.set(source, { value: JSON.stringify([old, active, replay]) });
  assert.equal(await removePublishedStatus(next.tx, { ...request, canonical: exact }), true);
  assert.deepEqual(next.data.get('visibility').content.supersededPlayingIds, [old.id]);
  assert.equal(syncedPlayingGuards([old.id], JSON.stringify([active, replay]), new Set([old.id]), item => item.id, exact).length, 0);
});

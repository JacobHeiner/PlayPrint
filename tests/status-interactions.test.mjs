import assert from 'node:assert/strict';
import test from 'node:test';
import { readOwnedSharedStatus } from '../app/services/status-interactions.js';
import { outgoingReactionSignal, incomingReactionSignals, outgoingCommentSignal, incomingCommentSignals } from '../app/domain/social-achievements.js';

const uid = 'owner';
const postId = encodeURIComponent('owner:status:v7-delete-aware:exact');
const section = 'apps/playprint/profileSections/owner/sections/activity';
const publicStatus = 'apps/playprint/activity/' + postId;
const protectedStatus = section + '/posts/' + postId;
const stored = { authorId: uid, type: 'status', feedShared: true, name: 'Exact Game', gameId: 'game-exact', time: 15 };

function fixture(options = {}) {
  const seen = [];
  const paths = {
    [section]: options.settings,
    [publicStatus]: options.published,
    [protectedStatus]: options.archived,
  };
  const fs = {
    doc: (path, ...next) => [path, ...next].filter(Boolean).join('/'),
    getDocFromServer: async path => {
      seen.push(path);
      const value = path === section && options.latest && seen.filter(read => read === section).length > 1 ?
        options.latest : paths[path];
      if (value instanceof Error) throw value;
      return { exists: () => !!value, data: () => value };
    },
  };
  return { seen, read: (id = postId) => readOwnedSharedStatus(fs, '', uid, id) };
}

test('status notification opens only the exact shared public or mutual-friend archive server row', async () => {
  const pub = fixture({ published: stored, archived: { ...stored, name: 'Other' } });
  assert.equal((await pub.read()).name, 'Exact Game');
  assert.deepEqual(pub.seen, [section, publicStatus, section]);
  const friend = fixture({ settings: { audience: 'friends', content: {} }, archived: stored, published: { ...stored, name: 'Stale public' } });
  assert.equal((await friend.read()).postId, postId);
  assert.deepEqual(friend.seen, [section, protectedStatus, section]);
});

test('status notification excludes unshared, legacy, private, transitioning, missing and mismatched rows', async () => {
  for (const row of [{ ...stored, feedShared: false }, { ...stored, feedShared: undefined },
    { ...stored, type: 'review' }, { ...stored, authorId: 'someone-else' }, undefined]) {
    assert.equal(await fixture({ published: row }).read(), null);
  }
  for (const settings of [{ audience: 'private' }, { audience: 'public', content: { moving: true } }]) {
    const f = fixture({ settings, published: stored, archived: stored });
    assert.equal(await f.read(), null);
    assert.deepEqual(f.seen, [section]);
  }
  const unsafe = fixture({ published: stored });
  assert.equal(await unsafe.read('different/path'), null);
  assert.equal(await unsafe.read(encodeURIComponent('owner:status:legacy')), null);
  assert.deepEqual(unsafe.seen, []);
  const changed = fixture({ published: stored, latest: { audience: 'friends', content: { moving: true } } });
  assert.equal(await changed.read(), null);
  assert.deepEqual(changed.seen, [section, publicStatus, section]);
});

test('permission-denied status is unavailable, while a temporary read error remains retryable', async () => {
  const error = code => Object.assign(new Error(code), { code });
  assert.equal(await fixture({ published: error('permission-denied') }).read(), null);
  await assert.rejects(() => fixture({ published: error('unavailable') }).read(), { code: 'unavailable' });
});

test('generic achievements reuse the same status event IDs; review-specific thresholds remain review-only', () => {
  assert.equal(outgoingReactionSignal('actor', postId, uid, 1).id, outgoingReactionSignal('actor', postId, uid, 2).id);
  const entries = Array.from({ length: 25 }, (_, index) => ({ actorId: 'actor' + index, reaction: 'like' }));
  const live = incomingReactionSignals(uid, postId, 'status', entries, 1);
  const restored = incomingReactionSignals(uid, postId, 'status', entries, 2, true);
  assert.deepEqual(live.map(row => row.id), restored.map(row => row.id));
  assert.equal(live.some(row => row.unlock?.includes('achievement-32')), false);
  assert.equal(incomingReactionSignals(uid, postId, 'review', entries, 1).some(row => row.unlock?.includes('achievement-32')), true);
  const comment = { authorId: 'actor', id: 'comment-1', text: 'Hey' };
  assert.equal(outgoingCommentSignal('actor', postId, uid, comment, 1).id,
    outgoingCommentSignal('actor', postId, uid, { ...comment, text: 'Edited' }, 2).id);
  const incoming = incomingCommentSignals(uid, postId, [comment, comment], 1);
  assert.equal(incoming.length, 1);
});

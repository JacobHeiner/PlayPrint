import assert from 'node:assert/strict';
import test from 'node:test';
import { applyActivityChange, isRolloutStatusPost, statusPostId } from '../app/services/activity-sync.js';

const id = 'status:shared-v1:fixture';
const authorId = 'member';
const post = encodeURIComponent(authorId + ':' + id);
const source = 'preferences/events';
const tombstones = 'preferences/deleted-status';
const visibility = { settings: 'settings', archive: 'archive', marker: 'existing-visibility-marker' };
const status = { type: 'status', authorId };
const event = { id, gameId: 'game-a', time: 1 };
const unrelated = { id: 'legacy', gameId: 'game-b', time: 500 };
const deletion = {
  post, source: tombstones, expectedSource: JSON.stringify([id]), tombstones,
  statusId: id, deleteStatusCopies: true, statusEventsSource: source, visibility,
};
function fixture(options = {}) {
  const docs = new Map([
    [source, { value: JSON.stringify(options.events ?? [event, unrelated]) }],
    [tombstones, { value: JSON.stringify(options.tombstones ?? [id]) }],
    ['settings', options.settings],
    [post, options.public],
    ['archive', options.protected],
  ]);
  const mutations = [];
  return {
    mutations, docs,
    tx: {
      async get(key) {
        assert.equal(mutations.length, 0, 'transaction reads must precede mutations');
        return { exists: () => docs.get(key) !== undefined, data: () => docs.get(key) };
      },
      set(key, data) { mutations.push(['set', key, data]); docs.set(key, data); },
      delete(key) { mutations.push(['delete', key]); docs.delete(key); },
    },
  };
}

test('only status rows created with the deletion-aware release enter newly exposed feed surfaces', () => {
  assert.equal(isRolloutStatusPost({ ...status, postId: post }), true);
  assert.equal(isRolloutStatusPost({ ...status, postId: encodeURIComponent(authorId + ':status:old') }), false);
  assert.equal(isRolloutStatusPost({ ...status, authorId: 'other', postId: post }), false);
  assert.equal(isRolloutStatusPost({ ...status, type: 'review', postId: post }), false);
  assert.equal(statusPostId({ gameId: 'legacy-edition', time: 123 }), 'status:legacy-edition:123');
});

test('Delete Status atomically removes only the authorized exact event and its public/protected copies', async () => {
  const { tx, mutations } = fixture({public: status, protected: status, settings: { audience: 'friends' }});
  assert.equal(await applyActivityChange(tx, { ...deletion, statusEventsTimestamp: 'server clock' }), true);
  assert.deepEqual(mutations, [
    ['set', source, { value: JSON.stringify([unrelated]), updatedAt: 'server clock' }],
    ['delete', post], ['delete', visibility.archive],
  ]);
});

test('Delete Status does not bypass unconfirmed intent, ongoing visibility migration, or delete review-shaped rows', async () => {
  for (const options of [{tombstones: []}, {settings: { content: { moving: true } }}]) {
    const { tx, mutations } = fixture({ ...options, public: status });
    assert.equal(await applyActivityChange(tx, deletion), false);
    assert.deepEqual(mutations, []);
  }
  const { tx, mutations } = fixture({ events: [], public: { type: 'review' } });
  assert.equal(await applyActivityChange(tx, deletion), true);
  assert.deepEqual(mutations, []);
});

test('the shared writer cannot recreate a deleted status even with an old local copy', async () => {
  const { tx, mutations } = fixture({events:[event]});
  assert.equal(await applyActivityChange(tx, {
    post, source, expectedSource: JSON.stringify([event]), tombstones, statusId: id, payload: status, visibility,
  }), false);
  assert.deepEqual(mutations, []);
});

test('a valid acknowledged deletion is idempotent before or after a reconnect', async () => {
  const { tx, mutations } = fixture({events: [unrelated]});
  assert.equal(await applyActivityChange(tx, deletion), true);
  assert.equal(await applyActivityChange(tx, deletion), true);
  assert.deepEqual(mutations, []);
});

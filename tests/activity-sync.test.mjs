import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyActivityChange, invalidateActivityReceipts, reviewsKey } from '../app/services/activity-sync.js';

const post = 'activity/player%3Areview%3A1';
const source = 'preferences/reviews';
const tombstones = 'preferences/deleted';
const payload = {
  type: 'review', score: 95, note: 'Updated',
  breakdown: { overall: null, groups: [{ earned: 2, weight: 5, items: [2, 'NA', null] }], bonus: 0 },
};

function fixture({ value = 'confirmed reviews', deleted = '[]', existing, setting } = {}) {
  const documents = new Map([[source, { value }], [tombstones, { value: deleted }], [post, existing], ['settings', setting]]);
  const calls = [];
  const transaction = {
    async get(ref) {
      calls.push(['get', ref]);
      return { data: () => documents.get(ref), exists: () => documents.get(ref) !== undefined };
    },
    set(ref, data) { calls.push(['set', ref, data]); },
    delete(ref) { calls.push(['delete', ref]); },
  };
  return { transaction, calls };
}

test('activity sync does not publish over a newer private review or revive a deleted review', async () => {
  for (const state of [{ value: 'newer reviews' }, { deleted: '["1"]' }]) {
    const { transaction, calls } = fixture(state);
    assert.equal(await applyActivityChange(transaction, {
      post, source, expectedSource: 'confirmed reviews', tombstones, reviewId: '1', payload,
    }), false);
    assert.ok(calls.every(([action, ref]) => action === 'get' && ref !== post));
  }
});

test('activity sync preserves the post ID and breakdown, and skips equivalent Firestore data', async () => {
  for (const existing of [undefined, { ...payload, note: 'Old' }, {
    breakdown: payload.breakdown, note: payload.note, score: payload.score, type: payload.type,
  }]) {
    const { transaction, calls } = fixture({ existing });
    assert.equal(await applyActivityChange(transaction, {
      post, source, expectedSource: 'confirmed reviews', tombstones, reviewId: '1', payload,
    }), true);
    assert.deepEqual(calls.filter(([action]) => action === 'set'),
      existing?.note === payload.note ? [] : [['set', post, payload]]);
  }
});

test('activity deletion is idempotent and uses a confirmed tombstone', async () => {
  for (const existing of [undefined, payload]) {
    const { transaction, calls } = fixture({ deleted: '["1"]', existing });
    assert.equal(await applyActivityChange(transaction, {
      post, source: tombstones, expectedSource: '["1"]',
    }), true);
    assert.deepEqual(calls.filter(([action]) => action === 'delete'), existing ? [['delete', post]] : []);
  }
});


test('loading a newer review invalidates only that review’s earlier receipt', () => {
  const receipts = { 'review:1': 'old', 'review:2': 'unchanged', status: 'status' };
  const before = JSON.stringify([{ id: '1', note: 'Old' }, { id: '2', note: 'Keep' }]);
  const after = JSON.stringify([{ id: '2', note: 'Keep' }, { id: '1', note: 'New' }]);
  assert.equal(invalidateActivityReceipts(receipts, reviewsKey, before, after), true);
  assert.deepEqual(receipts, { 'review:2': 'unchanged', status: 'status' });
});


test('activity sync pauses during visibility migration and publishes restricted reviews to the protected path', async () => {
  const visibility = { settings: 'settings', archive: 'archive', marker: 'marker' };
  const change = { post, source, expectedSource: 'confirmed reviews', payload: { ...payload, authorId: 'player' }, visibility };
  const moving = fixture({ setting: { audience: 'friends', content: { moving: true } } });
  assert.equal(await applyActivityChange(moving.transaction, change), false);
  assert.ok(moving.calls.every(([action]) => action === 'get'));

  const restricted = fixture({ setting: { audience: 'friends', content: {} } });
  assert.equal(await applyActivityChange(restricted.transaction, change), true);
  assert.deepEqual(restricted.calls.filter(([action]) => action === 'set'), [
    ['set', 'marker', { authorId: 'player', section: 'reviews' }],
    ['set', 'archive', change.payload],
  ]);
});

test('public projection retains an omitted existing platform but honors an explicit clear', async () => {
  const publicReview = { ...payload, authorId: 'owner', platform: 'Nintendo 3DS' };
  const { transaction, calls } = fixture({ existing: publicReview });
  const { platform: _platform, ...legacyPayload } = publicReview;
  const options = { post, source, expectedSource: 'confirmed reviews' };
  assert.equal(await applyActivityChange(transaction, {...options, payload: legacyPayload}), true);
  assert.equal(calls.some(([verb]) => verb === 'set'), false);
  assert.equal(await applyActivityChange(transaction, {...options, payload: {...legacyPayload, platform: null}}), true);
  assert.deepEqual(calls.filter(([verb]) => verb === 'set'), [['set', post, {...legacyPayload, platform: null}]]);
});

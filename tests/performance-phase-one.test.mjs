import test from 'node:test';
import assert from 'node:assert/strict';
import { createForegroundSyncGate } from '../app/state/foreground-sync.js';
import { latestOwnReview, newest } from '../app/domain/feed-order.js';
import { sameProfileProjection } from '../app/domain/profile-publication.js';

test('foreground sync folds paired browser events without swallowing reconnects or another account', () => {
  const accept = createForegroundSyncGate();
  assert.equal(accept('one', 0, true), true); // startup sweep
  assert.equal(accept('one', 120), false);
  assert.equal(accept('one', 130), false);
  assert.equal(accept('one', 1300), true);
  assert.equal(accept('one', 1301), false);
  assert.equal(accept('one', 1800, true), true); // reconnect
  assert.equal(accept('one', 1810), false);
  assert.equal(accept('two', 1810), true);
  assert.equal(accept('two', 2560), true);
});

test('controlled startup/return fixture reduces eight unchanged projection passes to three', () => {
  const events = [[0, true],[110],[135],[1600],[1610],[4000,true],[4011],[4013]];
  const leases = createForegroundSyncGate();
  const after = events.filter(([time, reconnect]) => leases('player', time, reconnect)).length;
  assert.equal(after, 3);
  assert.deepEqual([events.length * 9, after * 9], [72, 27]); // fully public, unchanged projections, no transaction retries
});

test('profile deduplication compares exact fields and ignores only map key order', () => {
  const projection = { displayName:'A', visibility:{ reviews:'friends', activity:'private' }, favorites:['g1','g2'], artwork:'' };
  assert.ok(sameProfileProjection(projection, { favorites:['g1','g2'], visibility:{ activity:'private', reviews:'friends' }, artwork:'', displayName:'A' }));
  assert.equal(sameProfileProjection(projection, { ...projection, visibility:{...projection.visibility, activity:'public'} }), false);
  assert.equal(sameProfileProjection(projection, { ...projection, favorites:['g2','g1'] }), false);
  assert.equal(sameProfileProjection(projection, { ...projection, extra:'' }), false);
  assert.equal(sameProfileProjection(projection, null), false);
});

test('owner Home preview matches full pre-existing sort across normal, tied, and edited reviews', () => {
  const rows = Array.from({length:1000}, (_, i) => ({id: i===997 ? 'é' : i===998 ? 'z' : 'id-' + i, saved:i>=995 ? 1000000 : i}));
  const expected = uid => rows.map(row => ({
    time:row.saved, postId:uid ? encodeURIComponent(uid + ':review:' + row.id) : row.id, row,
  })).sort(newest)[0]?.row;
  for (const uid of [null,'user-one']) {
    assert.equal(latestOwnReview(rows, uid), expected(uid));
    assert.equal(latestOwnReview(rows.slice().reverse(), uid), expected(uid));
  }
  rows[3].saved = 2000000;
  assert.equal(latestOwnReview(rows, 'user-one'), rows[3]);
  assert.equal(latestOwnReview([], 'user-one'), undefined);
});

test('legacy missing timestamps retain the old stable sort behavior', () => {
  const rows = [{ id:'a', saved:100 }, { id:'z' }, { id:'c', saved:50 }];
  const expected = rows.map(row => ({ row, time:row.saved, postId:row.id })).sort(newest)[0].row;
  assert.equal(latestOwnReview(rows, null), expected);
});

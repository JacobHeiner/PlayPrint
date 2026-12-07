import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectNotifications, isNotificationSwipe, isUnreadNotification, rememberNotifications,
  notificationPreviewCounts, notificationPreviewPosition, reviewIdForNotification,
} from '../app/domain/notifications.js';
import { claimNotificationPreview, dismissNotifications, localNotifications, notificationLegacyCutoff, notificationPreviewCutoff, saveReceivedNotifications, subscribeNotifications } from '../app/services/notifications.js';

const follow = { id: 'follow:a:5', kind: 'follow', from: 'a', time: 5, legacySeenId: 'follow:a' };
const row = (id, time) => ({ id: 'review-event:' + id, kind: 'comment', time, from: 'b', postId: 'post' });

test('pending includes previous seen items until dismissed, sorts by time and deduplicates', () => {
  const seen = new Set(['follow:a']);
  const comment = row('x', 12);
  assert.equal(isUnreadNotification(follow, seen), false);
  assert.equal(isUnreadNotification(comment, seen), true);
  assert.deepEqual(collectNotifications([follow], [comment, comment], new Set()), [comment, follow]);
  assert.deepEqual(collectNotifications([follow], [comment], new Set([comment.id])), [follow]);
  assert.deepEqual(collectNotifications([follow], [comment], new Set([comment.id, follow.id])), []);
});

test('received review events are stable on repeated evidence and bounded', () => {
  const prior = Array.from({length: 200}, (_, i) => row(i, 500 - i));
  const older = row('older', 3);
  const newest = row('newest', 501);
  const next = rememberNotifications(prior, [prior[0], older, newest, newest]);
  assert.equal(next.records.length, 200);
  assert.deepEqual(next.added, [newest]);
  assert.equal(next.records[0], newest);
});

test('notifications target an exact review owned by this account; horizontal swipe does not treat scrolling as dismissal', () => {
  const id = 'local:%3A unicode ?';
  const post = encodeURIComponent('current:review:' + id);
  assert.equal(reviewIdForNotification('current', post), id);
  assert.equal(reviewIdForNotification('another', post), null);
  assert.equal(reviewIdForNotification('current', 'current%3Areview%3A%'), null);
  assert.equal(isNotificationSwipe(72, -8), true);
  assert.equal(isNotificationSwipe(-80, 15), true);
  assert.equal(isNotificationSwipe(72, 81), false);
  assert.equal(isNotificationSwipe(40, 2), false);
});

test('device dismissals isolate users, survive reads, and never interrupt the evidence drain', () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  globalThis.window = {addEventListener() {}};
  subscribeNotifications(() => { throw new Error('simulated UI failure'); });
  const comment = row('local', 12);
  assert.doesNotThrow(() => saveReceivedNotifications('test-account', [comment]));
  dismissNotifications('test-account', [comment.id, follow.id]);
  assert.deepEqual(localNotifications('test-account').dismissed, [comment.id, follow.id]);
  assert.deepEqual(localNotifications('other-account').received, []);
  assert.deepEqual(localNotifications('other-account').dismissed, []);
  assert.equal(notificationLegacyCutoff('test-account', 30), 30);
  assert.equal(notificationLegacyCutoff('test-account', 99), 30);
  assert.equal(notificationLegacyCutoff('other-account', 90), 90);
  saveReceivedNotifications('test-account', Array.from({length: 200}, (_, i) => row('new' + i, 100 + i)));
  assert.deepEqual(localNotifications('test-account').dismissed, [follow.id]);
  saveReceivedNotifications('test-account', [comment]);
  assert.equal(localNotifications('test-account').received.some(r => r.id === comment.id), false);
});

test('notification summary only counts distinct arrivals by kind', () => {
  const comment = row('arriving', 20);
  assert.deepEqual(notificationPreviewCounts([follow, comment, comment, {...row('react', 21), kind: 'reaction'}]),
    {reaction: 1, comment: 1, follow: 1});
  assert.deepEqual(notificationPreviewCounts([follow]), {reaction: 0, comment: 0, follow: 1});
});

test('notification preview stays within the viewport and aligns the notch to the bell, including at either edge', () => {
  const viewport = {left: 0, top: 0, width: 320, height: 600};
  const size = {width: 105, height: 31};
  for (const left of [0, 142, 290]) {
    const box = notificationPreviewPosition({left, right: left + 30, top: 36, bottom: 66}, size, viewport);
    assert.ok(box.left >= 8 && box.left + size.width <= 312);
    assert.equal(box.left + box.notch, left + 15);
    assert.equal(box.top, 75);
    assert.equal(box.above, false);
  }
  const scrolledView = {left: 101, top: 20, width: 200, height: 440};
  const box = notificationPreviewPosition({left: 260, right: 290, top: 410, bottom: 440}, size, scrolledView);
  assert.equal(box.above, true);
  assert.equal(box.top, 370);
  assert.equal(box.left + box.notch, 275);
  assert.equal(box.left + size.width, 293);
});

test('preview claims persist across a module reload and never change unread or dismissal state', async () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  const reaction = {...row('reviewed-by-friend', 41), kind: 'reaction'};
  assert.equal(notificationPreviewCutoff('preview-account', 40), 40);
  saveReceivedNotifications('preview-account', [reaction]);
  const recentFollow = {...follow, time: 42};
  assert.deepEqual([...claimNotificationPreview('preview-account', [reaction, reaction, recentFollow])], [reaction.id, follow.id]);
  assert.deepEqual([...claimNotificationPreview('preview-account', [reaction])], []);
  const fresh = await import('../app/services/notifications.js?preview-reload');
  assert.equal(fresh.notificationPreviewCutoff('preview-account', 90), 40);
  const offlineArrival = row('while-closed', 70);
  assert.ok(offlineArrival.time >= fresh.notificationPreviewCutoff('preview-account', 90));
  assert.deepEqual([...fresh.claimNotificationPreview('preview-account', [recentFollow, offlineArrival])], [offlineArrival.id]);
  assert.deepEqual([...fresh.claimNotificationPreview('other-preview-account', [recentFollow])], [follow.id]);
  const state = fresh.localNotifications('preview-account');
  assert.deepEqual(state.dismissed, []);
  assert.deepEqual(state.received, [reaction]);
  assert.equal(isUnreadNotification(reaction, new Set()), true);
});

test('preview receipts remain bounded without replaying retired arrivals', () => {
  const uid = 'preview-overflow';
  notificationPreviewCutoff(uid, 10);
  claimNotificationPreview(uid, Array.from({length: 1005}, (_, i) => row(i, 20 + i)));
  const state = localNotifications(uid);
  assert.equal(state.previewed.length, 1000);
  assert.equal(state.previewSince, 25);
  assert.deepEqual([...claimNotificationPreview(uid, [row(1, 21), row(5, 25)])], []);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectNotifications, isNotificationSwipe, isUnreadNotification, rememberNotifications,
  reviewIdForNotification,
} from '../app/domain/notifications.js';
import { dismissNotifications, localNotifications, notificationLegacyCutoff, saveReceivedNotifications, subscribeNotifications } from '../app/services/notifications.js';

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

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';

const local = /^(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
test('published status and mutual-friend archive support existing social writes and verified inbox without changing privacy', { skip: !local }, async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-playprint-status-interactions',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
  try {
    await env.clearFirestore();
    const account = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).firestore();
    const owner = account('owner'), actor = account('actor'), stranger = account('stranger');
    const root = 'apps/playprint';
    const postId = 'owner%3Astatus%3Aexact';
    const publicPath = root + '/activity/' + postId;
    const section = root + '/profileSections/owner/sections/activity';
    const archive = section + '/posts/' + postId;
    const marker = root + '/activityVisibility/' + postId;
    const post = {
      authorId: 'owner', displayName: 'Owner', type: 'status', name: 'Testing Game', time: Date.now(),
      score: 0, note: '', action: 'Started playing', gameId: 'game-1',
    };
    const postReaction = db => doc(db, publicPath + '/reactions/actor');
    const comment = (db, id) => doc(db, publicPath + '/comments/' + id);
    const event = (db, id) => doc(db, root + '/socialAchievementInboxes/owner/events/' + id);
    const envelope = () => ({ recipientUid: 'owner', actorUid: 'actor', postId, postType: 'status', createdAt: serverTimestamp() });
    const commentEvidence = id => ({ ...envelope(), kind: 'comment', collectionName: 'comments', commentId: id, text: 'Nice' });
    await assertSucceeds(setDoc(doc(owner, publicPath), post));
    await assertSucceeds(setDoc(postReaction(actor), { reaction: 'like', createdAt: serverTimestamp() }));
    await assertSucceeds(setDoc(event(actor, postId + '__actor'), { ...envelope(), kind: 'reaction', reaction: 'like' }));
    await assertFails(setDoc(event(actor, postId + '__actor'), { ...envelope(), kind: 'reaction', reaction: 'like' }));
    await assertSucceeds(setDoc(comment(actor, 'public'), { authorId: 'actor', text: 'Nice', createdAt: serverTimestamp() }));
    await assertSucceeds(setDoc(event(actor, postId + '__comment__public'), commentEvidence('public')));
    await assertFails(getDoc(event(actor, postId + '__comment__public')));
    assert.equal((await assertSucceeds(getDoc(event(owner, postId + '__comment__public')))).data().postType, 'status');
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await setDoc(doc(db, root + '/follows/owner_actor'), { from: 'owner', to: 'actor' });
      await setDoc(doc(db, root + '/follows/actor_owner'), { from: 'actor', to: 'owner' });
    });
    await assertSucceeds(setDoc(doc(owner, section), { audience: 'friends', content: {} }));
    const move = writeBatch(owner);
    move.set(doc(owner, archive), post);
    move.set(doc(owner, marker), { authorId: 'owner', section: 'activity' });
    move.delete(doc(owner, publicPath));
    await assertSucceeds(move.commit());
    await assertFails(getDoc(postReaction(stranger)));
    await assertFails(setDoc(comment(stranger, 'stranger'), { authorId: 'stranger', text: 'Nice', createdAt: serverTimestamp() }));
    await assertSucceeds(setDoc(comment(actor, 'friend'), { authorId: 'actor', text: 'Nice', createdAt: serverTimestamp() }));
    await assertSucceeds(setDoc(event(actor, postId + '__comment__friend'), commentEvidence('friend')));
    await assertSucceeds(setDoc(doc(owner, section), { audience: 'private', content: {} }));
    await assertFails(getDoc(postReaction(actor)));
    await assertFails(setDoc(comment(actor, 'private'), { authorId: 'actor', text: 'Nice', createdAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(doc(owner, archive)));
    await assertFails(getDoc(postReaction(owner)));
  } finally {
    await env.cleanup();
  }
});

test('existing authenticated inbox emits app notices only for status updates still explicitly shared', { skip: !local }, async () => {
  const { initializeAchievementStore, flushSocialAchievementEvidence, flushSocialAchievementDelivery,
    queueSocialAchievementEvidence, getCachedAchievementState } = await import('../app/services/achievement-store.js');
  const { localNotifications, dismissNotifications } = await import('../app/services/notifications.js');
  const fs = await import('firebase/firestore');
  const env = await initializeTestEnvironment({
    projectId: 'demo-playprint-status-inbox-app',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memory = new Map();
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: {
    getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value),
    removeItem: key => memory.delete(key),
  }, configurable: true });
  try {
    await env.clearFirestore();
    const account = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).firestore();
    const owner = account('recipient'), actor = account('sender');
    const root = 'apps/playprint';
    initializeAchievementStore(fs, actor, 'sender');
    await flushSocialAchievementEvidence();
    const publish = async (id, addition) => {
      const path = root + '/activity/' + id;
      await assertSucceeds(setDoc(doc(owner, path), {
        authorId: 'recipient', displayName: 'Recipient', type: 'status', name: 'Testing Game', time: Date.now(),
        score: 0, note: '', action: 'Started playing', gameId: 'game-1', ...addition,
      }));
      return path;
    };
    const comment = async (id, path, type) => {
      const commentId = 'comment-1';
      const evidenceId = id + '__comment__' + commentId;
      assert.equal(queueSocialAchievementEvidence({ id: evidenceId, actorUid: 'sender', recipientUid: 'recipient',
        kind: 'comment', postId: id, postType: type, collectionName: 'comments', commentId, text: 'Nice' }), true);
      await assertSucceeds(setDoc(doc(actor, path + '/comments/' + commentId), {
        authorId: 'sender', text: 'Nice', createdAt: serverTimestamp(),
      }));
      await flushSocialAchievementDelivery();
      assert.equal((await getDoc(doc(owner, root + '/socialAchievementInboxes/recipient/events/' + evidenceId))).exists(), true);
    };
    const id = name => encodeURIComponent('recipient:status:v7-delete-aware:' + name);
    const shared = await publish(id('explicit'), { feedShared: true });
    const revoked = await publish(id('revoked'), { feedShared: true });
    const legacy = await publish('legacy-status', { feedShared: true });
    const review = await publish('review-post', {
      type: 'review', calculatedScore: 0, personalAdjustment: 0, finalScore: 0, containsSpoilers: false,
    });
    await comment(id('explicit'), shared, 'status');
    await comment(id('revoked'), revoked, 'status');
    await comment('legacy-status', legacy, 'status');
    await comment('review-post', review, 'review');
    await assertSucceeds(fs.updateDoc(doc(owner, revoked), { feedShared: false }));
    initializeAchievementStore(fs, owner, 'recipient');
    await flushSocialAchievementEvidence();
    const notices = localNotifications('recipient').received;
    assert.deepEqual(notices.map(row => [row.postId, row.postType]).sort(), [
      [id('explicit'), 'status'], ['review-post', undefined],
    ]);
    assert.equal(notices.find(row => row.postType === 'status').from, '', 'status notices never store sender details');
    const before = getCachedAchievementState();
    assert.equal(before?.progress['achievement-6'], 4, 'existing eligible comments, including legacy, keep their existing achievement progress');
    dismissNotifications('recipient', [notices.find(row => row.postType === 'status').id]);
    await flushSocialAchievementEvidence();
    assert.deepEqual(getCachedAchievementState(), before);
    assert.equal(localNotifications('recipient').dismissed.length, 1);
    assert.equal((await fs.getDocs(fs.collection(owner, root + '/socialAchievementInboxes/recipient/events'))).size, 0);
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
    else delete globalThis.navigator;
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
    await env.cleanup();
  }
});

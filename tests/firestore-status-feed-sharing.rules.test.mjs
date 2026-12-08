import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before, beforeEach } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { activityStatusId, removePublishedStatus } from '../app/services/activity-sync.js';

const local = /^(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
const projectId = 'demo-playprint-status-feed-sharing';
const root = 'apps/playprint';
const owner = 'publisher';
const viewer = 'player';
const statusId = 'status:v7-delete-aware:test';
const postId = encodeURIComponent(owner + ':' + statusId);
const publicPost = root + '/activity/' + postId;
const section = root + '/profileSections/' + owner + '/sections/activity';
const protectedPost = section + '/posts/' + postId;
const visibilityMarker = root + '/activityVisibility/' + postId;
const toggleProbe = root + '/featureRules/statusFeedSharing';
const ownerPreference = key => root + '/users/' + owner + '/preferences/' + key;
const legacyPost = {
  authorId: owner, displayName: 'Publisher', type: 'status',
  name: 'Synthetic Game', gameId: 'fixture', time: 100, action: 'Started playing', note: '', score: 0,
};
const claims = { firebase: { sign_in_provider: 'password' } };
let env;
before(async () => {
  if (local) env = await initializeTestEnvironment({
    projectId, firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
beforeEach(async () => { if (env) await env.clearFirestore(); });
after(async () => { await env?.cleanup(); });

const player = (uid = viewer) => env.authenticatedContext(uid, claims).firestore();
function reaction(db, id = viewer) { return doc(db, publicPost + '/reactions/' + id); }
function comment(db, id) { return doc(db, publicPost + '/comments/' + id); }
function reply(db, id) { return doc(db, publicPost + '/commentReplies/' + id); }
function inbox(db, id) { return doc(db, root + '/socialAchievementInboxes/' + owner + '/events/' + id); }
function commentData() { return { authorId: viewer, text: 'A synthetic comment', createdAt: serverTimestamp() }; }
function reactionData() { return { reaction: 'like', createdAt: serverTimestamp() }; }
function envelope() { return { recipientUid: owner, actorUid: viewer, postId, postType: 'status', createdAt: serverTimestamp() }; }

test('feature probe is readable without a document; creation and collection listing remain denied', { skip: !local }, async () => {
  const author = player(owner), guest = env.unauthenticatedContext().firestore();
  assert.equal((await assertSucceeds(getDoc(doc(author, toggleProbe)))).exists(), false);
  assert.equal((await assertSucceeds(getDoc(doc(guest, toggleProbe)))).exists(), false);
  await assertFails(getDocs(collection(author, root + '/featureRules')));
  await assertFails(setDoc(doc(author, toggleProbe), { ready: true }));
});

test('public edits preserve explicit status consent and allow only Boolean values; off leaves Play Activity readable but hides interactions', { skip: !local }, async () => {
  const author = player(owner), visitor = player();
  await assertFails(setDoc(doc(author, publicPost), { ...legacyPost, feedShared: 'true' }));
  await assertSucceeds(setDoc(doc(author, publicPost), { ...legacyPost, feedShared: true }));
  await assertSucceeds(setDoc(reaction(visitor), reactionData()));
  await assertSucceeds(setDoc(comment(visitor, 'old'), commentData()));
  await assertSucceeds(setDoc(reply(visitor, 'old'), { ...commentData(), parentId: 'old' }));
  await assertFails(setDoc(doc(author, publicPost), { ...legacyPost, note: 'Stale full replacement' }));
  await assertFails(setDoc(doc(visitor, publicPost), { ...legacyPost, feedShared: false }));
  await assertSucceeds(setDoc(doc(author, publicPost), { ...legacyPost, feedShared: false }));
  assert.equal((await assertSucceeds(getDoc(doc(visitor, publicPost)))).data().feedShared, false);
  await assertFails(getDoc(reaction(visitor)));
  await assertFails(getDoc(comment(visitor, 'old')));
  await assertFails(getDoc(reply(visitor, 'old')));
  await assertFails(setDoc(reaction(visitor), reactionData()));
  await assertFails(updateDoc(reaction(visitor), { reaction: 'love' }));
  await assertFails(updateDoc(comment(visitor, 'old'), { text: 'Edited without consent' }));
  await assertFails(setDoc(comment(visitor, 'after-off'), commentData()));
  await assertFails(setDoc(reply(visitor, 'after-off'), { ...commentData(), parentId: 'old' }));
  await assertFails(setDoc(inbox(visitor, postId + '__' + viewer), { ...envelope(), kind: 'reaction', reaction: 'like' }));
  await assertFails(setDoc(inbox(visitor, postId + '__comment__old'), {
    ...envelope(), kind: 'comment', collectionName: 'comments', commentId: 'old', text: 'A synthetic comment',
  }));
  await assertSucceeds(setDoc(doc(author, publicPost), { ...legacyPost, feedShared: true }));
  assert.equal((await assertSucceeds(getDoc(reaction(visitor)))).exists(), true);
  await assertSucceeds(setDoc(inbox(visitor, postId + '__' + viewer), { ...envelope(), kind: 'reaction', reaction: 'like' }));
});

test('friends and private retain audience; migrating a status cannot strip its explicit sharing field', { skip: !local }, async () => {
  const author = player(owner), friend = player(), outsider = player('outsider');
  await assertSucceeds(setDoc(doc(author, publicPost), { ...legacyPost, feedShared: false }));
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, root + '/follows/' + owner + '_' + viewer), { from: owner, to: viewer });
    await setDoc(doc(db, root + '/follows/' + viewer + '_' + owner), { from: viewer, to: owner });
  });
  await assertSucceeds(setDoc(doc(author, section), { audience: 'friends', content: { moving: true } }));
  function archive(value) {
    const batch = writeBatch(author);
    batch.set(doc(author, protectedPost), value);
    batch.set(doc(author, visibilityMarker), { authorId: owner, section: 'activity' });
    batch.delete(doc(author, publicPost));
    return batch.commit();
  }
  await assertFails(archive(legacyPost));
  await assertSucceeds(archive({ ...legacyPost, feedShared: false }));
  await assertSucceeds(setDoc(doc(author, section), { audience: 'friends', content: {} }));
  assert.equal((await assertSucceeds(getDoc(doc(friend, protectedPost)))).data().feedShared, false);
  await assertFails(getDoc(doc(outsider, protectedPost)));
  await assertFails(setDoc(reaction(friend), reactionData()));
  await assertFails(setDoc(doc(author, protectedPost), legacyPost));
  await assertFails(setDoc(doc(author, protectedPost), { ...legacyPost, feedShared: null }));
  await assertSucceeds(setDoc(doc(author, protectedPost), { ...legacyPost, feedShared: true }));
  await assertSucceeds(setDoc(reaction(friend), reactionData()));
  await assertSucceeds(setDoc(inbox(friend, postId + '__' + viewer), { ...envelope(), kind: 'reaction', reaction: 'like' }));
  await assertFails(getDoc(reaction(outsider)));
  await assertSucceeds(setDoc(doc(author, section), { audience: 'private', content: {} }));
  await assertFails(getDoc(doc(friend, protectedPost)));
  await assertFails(getDoc(reaction(friend)));
  await assertFails(setDoc(comment(friend, 'no-access'), commentData()));
  assert.equal((await assertSucceeds(getDoc(doc(author, protectedPost)))).exists(), true);

  await assertSucceeds(setDoc(doc(author, section), { audience: 'public', content: { moving: true } }));
  function restore(value) {
    const batch = writeBatch(author);
    batch.set(doc(author, publicPost), value);
    batch.delete(doc(author, protectedPost));
    batch.delete(doc(author, visibilityMarker));
    return batch.commit();
  }
  await assertFails(restore(legacyPost));
  await assertSucceeds(restore({ ...legacyPost, feedShared: true }));
  assert.equal((await assertSucceeds(getDoc(doc(friend, publicPost)))).data().feedShared, true);
});

test('legacy status and review writes keep existing behavior; feedShared is not accepted on reviews', { skip: !local }, async () => {
  const author = player(owner), visitor = player();
  const legacyId = encodeURIComponent(owner + ':status:legacy:100');
  const legacyPath = root + '/activity/' + legacyId;
  await assertSucceeds(setDoc(doc(author, legacyPath), legacyPost));
  await assertSucceeds(setDoc(doc(author, legacyPath), { ...legacyPost, note: 'Ordinary legacy edit' }));
  await assertSucceeds(setDoc(doc(visitor, legacyPath + '/reactions/' + viewer), reactionData()));
  await assertSucceeds(setDoc(inbox(visitor, legacyId + '__' + viewer), { ...envelope(), postId: legacyId, kind: 'reaction', reaction: 'like' }));
  const reviewPath = root + '/activity/' + encodeURIComponent(owner + ':review:fixture');
  const review = { ...legacyPost, type: 'review', action: 'posted a review', calculatedScore: 60, finalScore: 60, score: 60, personalAdjustment: 0 };
  await assertFails(setDoc(doc(author, reviewPath), { ...review, feedShared: false }));
  await assertSucceeds(setDoc(doc(author, reviewPath), review));
  await assertSucceeds(setDoc(doc(visitor, reviewPath + '/reactions/' + viewer), reactionData()));
  const reviewSection = root + '/profileSections/' + owner + '/sections/reviews';
  await assertSucceeds(setDoc(doc(author, reviewSection), { audience: 'friends', content: {} }));
  await assertFails(setDoc(doc(author, reviewSection + '/posts/noncanonical'), { ...review, feedShared: true }));
});

test('existing exact status deletion still removes the shared status and hides prior interactions', { skip: !local }, async () => {
  const author = player(owner), visitor = player();
  await assertSucceeds(setDoc(doc(author, publicPost), { ...legacyPost, feedShared: true }));
  await assertSucceeds(setDoc(comment(visitor, 'before-delete'), commentData()));
  const events = ownerPreference('playprint.activity.v1'), intent = ownerPreference('playprint.deletedStatusIds');
  const keep = { id: 'status:unrelated', gameId: 'other', time: 200 };
  await assertSucceeds(setDoc(doc(author, events), { value: JSON.stringify([{ id: statusId, gameId: 'fixture', time: 100 }, keep]) }));
  await assertSucceeds(setDoc(doc(author, intent), { value: JSON.stringify([statusId]) }));
  const removed = await assertSucceeds(runTransaction(author, tx => removePublishedStatus(tx, {
    authorId: owner, id: statusId, intent: doc(author, intent), events: doc(author, events),
    publicCopy: doc(author, publicPost), protected: { settings: doc(author, section), copy: doc(author, protectedPost) },
    identify: activityStatusId, timestamp: serverTimestamp,
  })));
  assert.equal(removed, true);
  assert.equal((await assertSucceeds(getDoc(doc(visitor, publicPost)))).exists(), false);
  assert.deepEqual(JSON.parse((await assertSucceeds(getDoc(doc(author, events)))).data().value), [keep]);
  await assertFails(getDoc(comment(visitor, 'before-delete')));
  await assertFails(deleteDoc(doc(visitor, protectedPost)));
});

test('a status off Home keeps its note for authorized Play Activity readers without exposing hours', { skip: !local }, async () => {
  const author = player(owner), visitor = player();
  const ref = doc(author, publicPost);
  const summary = { ...legacyPost, feedShared: false, note: 'Synthetic personal status note' };
  await assertSucceeds(setDoc(ref, summary));
  assert.deepEqual((await assertSucceeds(getDoc(doc(visitor, publicPost)))).data(), summary);
  await assertFails(setDoc(ref, { ...summary, completionHours: 12 }));
  await assertSucceeds(deleteDoc(ref));

  await assertSucceeds(setDoc(doc(author, section), { audience: 'private', content: {} }));
  const archive = doc(author, protectedPost);
  await assertSucceeds(setDoc(archive, summary));
  assert.equal((await assertSucceeds(getDoc(archive))).data().note, summary.note);
  await assertFails(getDoc(doc(visitor, protectedPost)));
  assert.equal((await assertSucceeds(getDoc(doc(visitor, publicPost)))).exists(), false);
  await assertFails(setDoc(archive, { ...summary, completionHours: 12 }));
  await assertFails(setDoc(archive, { ...summary, reportedHours: 12 }));
});

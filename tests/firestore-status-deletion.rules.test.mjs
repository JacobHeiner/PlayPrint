import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, runTransaction, serverTimestamp, setDoc } from 'firebase/firestore';

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const localEmulator = /^(?:127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(emulatorHost || '');
const projectId = 'demo-playprint-status-deletion';
const base = 'apps/playprint';
const owner = 'test-status-owner';
const friend = 'test-status-friend';
const target = 'status:emulator-target';
const remaining = 'status:unrelated';
const event = { id: target, name: 'Target', gameId: 'game-1', time: 100 };
const kept = { id: remaining, name: 'Keep', gameId: 'game-2', time: 200 };
const statusPost = { authorId: owner, type: 'status', gameId: 'game-1', time: 100 };
const postId = id => encodeURIComponent(owner + ':' + id);
const published = id => base + '/activity/' + postId(id);
const section = base + '/profileSections/' + owner + '/sections/activity';
const privateCopy = id => section + '/posts/' + postId(id);
const preference = name => base + '/users/' + owner + '/preferences/' + name;
const events = preference('playprint.activity.v1');
const intent = preference('playprint.deletedStatusIds');
let env, removePublishedStatus;
before(async () => {
  if (!localEmulator) return;
  ({ removePublishedStatus } = await import('../app/services/activity-sync.js'));
  env = await initializeTestEnvironment({
    projectId, firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(async () => { await env?.cleanup(); });

function deleteStatus(db) {
  return runTransaction(db, transaction => removePublishedStatus(transaction, {
    authorId: owner, id: target, intent: doc(db, intent), events: doc(db, events),
    publicCopy: doc(db, published(target)),
    protected: { settings: doc(db, section), copy: doc(db, privateCopy(target)) },
    identify: row => row.id, timestamp: serverTimestamp,
  }));
}

test('tracked Firestore rules allow only the owner to delete exact shared status copies', { skip: !localEmulator }, async () => {
  for (const audience of ['public', 'friends']) {
    await env.clearFirestore();
    const targetPath = audience === 'public' ? published(target) : privateCopy(target);
    const remainingPath = audience === 'public' ? published(remaining) : privateCopy(remaining);
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await Promise.all([
        setDoc(doc(db, section), { audience, content: {} }),
        setDoc(doc(db, base + '/follows/' + owner + '_' + friend), { from: owner, to: friend }),
        setDoc(doc(db, base + '/follows/' + friend + '_' + owner), { from: friend, to: owner }),
        setDoc(doc(db, intent), { value: JSON.stringify([target]) }),
        setDoc(doc(db, events), { value: JSON.stringify([event, kept]) }),
        setDoc(doc(db, targetPath), statusPost),
        setDoc(doc(db, remainingPath), { ...statusPost, gameId: 'game-2' }),
        setDoc(doc(db, published('review:unrelated')), { authorId: owner, type: 'review' }),
      ]);
    });
    const visitor = env.authenticatedContext(friend, { firebase: { sign_in_provider: 'password' } }).firestore();
    const author = env.authenticatedContext(owner, { firebase: { sign_in_provider: 'password' } }).firestore();
    assert.equal((await assertSucceeds(getDoc(doc(visitor, targetPath)))).exists(), true);
    await assertFails(deleteStatus(visitor));
    await assertFails(deleteDoc(doc(visitor, targetPath)));
    assert.equal(await assertSucceeds(deleteStatus(author)), true);
    assert.equal((await assertSucceeds(getDoc(doc(visitor, targetPath)))).exists(), false);
    assert.equal((await assertSucceeds(getDoc(doc(visitor, remainingPath)))).exists(), true);
    assert.equal((await assertSucceeds(getDoc(doc(visitor, published('review:unrelated'))))).exists(), true);
    assert.deepEqual(JSON.parse((await getDoc(doc(author, events))).data().value), [kept]);
    assert.equal(await assertSucceeds(deleteStatus(author)), true);
  }
});

test('deleting a later private or friends status does not re-activate earlier history on another account', { skip: !localEmulator }, async () => {
  const old = { id: 'status:v7-delete-aware:prior', gameId: 'game-1', name: 'Target', time: 50, status: 'Playing' };
  for (const audience of ['public', 'friends', 'private']) {
    await env.clearFirestore();
    const targetPath = audience === 'public' ? published(target) : privateCopy(target);
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await Promise.all([
        setDoc(doc(db, section), { audience, content: {} }),
        setDoc(doc(db, base + '/follows/' + owner + '_' + friend), { from: owner, to: friend }),
        setDoc(doc(db, base + '/follows/' + friend + '_' + owner), { from: friend, to: owner }),
        setDoc(doc(db, intent), { value: JSON.stringify([target]) }),
        setDoc(doc(db, events), { value: JSON.stringify([old, { ...event, status: 'Paused' }, kept]) }),
        setDoc(doc(db, targetPath), { ...statusPost, note: 'deleted text' }),
      ]);
    });
    const author = env.authenticatedContext(owner, { firebase: { sign_in_provider: 'password' } }).firestore();
    const viewer = env.authenticatedContext(friend, { firebase: { sign_in_provider: 'password' } }).firestore();
    await assertSucceeds(deleteStatus(author));
    const settings = audience === 'private' ? author : viewer;
    if (audience === 'private') await assertFails(getDoc(doc(viewer, section)));
    assert.deepEqual((await getDoc(doc(settings, section))).data(), {
      audience, content: { supersededPlayingIds: [old.id] },
    });
    assert.deepEqual(JSON.parse((await getDoc(doc(author, events))).data().value), [old, kept]);
  }
});

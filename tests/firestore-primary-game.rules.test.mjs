import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before } from 'node:test';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, runTransaction, setDoc, updateDoc } from 'firebase/firestore';

const localEmulator = /^(?:127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
const root = 'apps/playprint';
const actor = 'primary-owner';
const friend = 'primary-friend';
const settingsPath = `${root}/profileSections/${actor}/sections/activity`;
const eventPath = `${root}/users/${actor}/preferences/playprint.activity.v1`;
const deletePath = `${root}/users/${actor}/preferences/playprint.deletedStatusIds`;
const game = { id: 'status:v7-delete-aware:alpha', gameId: 'igdb:11', name: 'Alpha', time: 100, status: 'Playing' };
const next = { id: 'status:v7-delete-aware:beta', gameId: 'igdb:22', name: 'Beta', time: 200, status: 'Playing' };
const marker = { gameId: game.gameId, eventId: game.id };
const other = { gameId: next.gameId, eventId: next.id };
const identify = event => event.id;
const identifyGame = event => event.gameId;
const tk = { firebase: { sign_in_provider: 'password' } };
let env, changePrimaryGame, clearPrimaryForActivity;

before(async () => {
  if (!localEmulator) return;
  ({ changePrimaryGame, clearPrimaryForActivity } = await import('../app/services/primary-game-state.js'));
  env = await initializeTestEnvironment({
    projectId:'demo-playprint-primary-game',
    firestore:{ rules:readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(async () => { await env?.cleanup(); });

test('owner primary syncs to a second device and respects the existing activity audience', { skip: !localEmulator }, async () => {
  const author = env.authenticatedContext(actor, tk).firestore();
  const secondDevice = env.authenticatedContext(actor, tk).firestore();
  const mutual = env.authenticatedContext(friend, tk).firestore();
  const otherViewer = env.authenticatedContext('other-viewer', tk).firestore();
  const select = (device, selection, expected) => runTransaction(device, tx => changePrimaryGame(tx, {
    settings: doc(device, settingsPath), events: doc(device, eventPath), deletions: doc(device, deletePath),
  }, selection, expected, identify, identifyGame));
  const read = async device => (await getDocFromServer(doc(device, settingsPath))).data().content;
  await setDoc(doc(author, eventPath), { value: JSON.stringify([game, next]) });
  await setDoc(doc(author, settingsPath), { audience:'friends', content:{ keep:'unrelated' } });
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, `${root}/follows/${actor}_${friend}`), { from:actor, to:friend });
    await setDoc(doc(db, `${root}/follows/${friend}_${actor}`), { from:friend, to:actor });
  });
  await assertFails(select(mutual, marker, null));
  assert.equal(await select(author, marker, null), true);
  assert.deepEqual((await read(secondDevice)).primaryGame, marker);
  assert.deepEqual((await read(mutual)).primaryGame, marker);
  await assertFails(read(otherViewer));
  assert.equal(await select(secondDevice, other, marker), true);
  assert.equal(await select(author, null, marker), false, 'stale device cannot clear a newer selection');
  assert.deepEqual((await read(author)).primaryGame, other);
  await updateDoc(doc(author, settingsPath), { audience:'private' });
  await assertFails(read(mutual));
  assert.deepEqual((await read(secondDevice)).primaryGame, other, 'owner still sees private selection');
  const paused = JSON.stringify([game, next, {...next, id:'next-paused', time:300, status:'Paused'}]);
  await runTransaction(author, async tx => {
    const ref = doc(author, settingsPath);
    const settings = (await tx.get(ref)).data();
    clearPrimaryForActivity(tx, ref, settings, paused, new Set(), identify, identifyGame);
    tx.set(doc(author, eventPath), { value: paused });
  });
  assert.deepEqual(await read(secondDevice), { keep:'unrelated' });
  assert.equal(await select(secondDevice, other, null), false, 'a stale event cannot be selected after pausing');
  assert.equal(await select(secondDevice, marker, null), true);
  assert.equal(await select(author, null, marker), true);
  assert.deepEqual(await read(author), { keep:'unrelated' });
});

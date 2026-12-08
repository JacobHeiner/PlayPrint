import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const local = /^(?:127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
const rulesFile = process.env.PLAYPRINT_PLATFORM_RULES_CANDIDATE || new URL('../firestore.rules', import.meta.url);
let env;
const base = 'apps/playprint';
const uid = 'fixture-owner';
const other = 'fixture-viewer';
const section = base + '/profileSections/' + uid + '/sections/activity';
const privatePath = section + '/posts/fixture-status';
const claim = { firebase: { sign_in_provider: 'password' } };
const status = { authorId: uid, type: 'status', displayName: 'Owner', name: 'Sample Game', time: 1,
  score: 0, action: 'Started playing', note: '', gameId: 'igdb:1' };
const review = { ...status, type: 'review', score: 90, calculatedScore: 90, finalScore: 90, personalAdjustment: 0, action: 'posted a review' };

before(async () => {
  if (local) env = await initializeTestEnvironment({
    projectId: 'demo-playprint-platform', firestore: { rules: readFileSync(rulesFile, 'utf8') },
  });
});
after(async () => await env?.cleanup());

test('proposed rules permit bounded owner-written review/status platforms without granting any new visibility', {skip:!local}, async () => {
  const author = env.authenticatedContext(uid, claim).firestore();
  const viewer = env.authenticatedContext(other, claim).firestore();
  const guest = env.unauthenticatedContext().firestore();
  const signal = base + '/featureRules/playPlatformV1';
  await assertSucceeds(getDoc(doc(author, signal)));
  await assertFails(getDoc(doc(guest, signal)));
  await assertFails(setDoc(doc(author, signal), { result: 'write still forbidden' }));

  const publicReview = doc(author, base + '/activity/fixture-review');
  const publicStatus = doc(author, base + '/activity/fixture-status');
  await assertSucceeds(setDoc(publicReview, review));
  await assertSucceeds(setDoc(publicReview, { ...review, platform: 'Nintendo 3DS' }));
  assert.equal((await assertSucceeds(getDoc(doc(guest, publicReview.path)))).data().platform,'Nintendo 3DS');
  await assertFails(setDoc(doc(viewer, publicReview.path), { ...review, platform: 'PC' }));
  await assertSucceeds(setDoc(publicReview, { ...review, platform: null }));
  await assertSucceeds(setDoc(publicStatus, { ...status, platform: 'Xbox Series X|S' }));
  for (const platform of [{ value:'PC' }, 32, ['PC'], '', ' ', 'a\nb', 'a'.repeat(65)]) {
    await assertFails(setDoc(publicReview, { ...review, platform }));
    await assertFails(setDoc(publicStatus, { ...status, platform }));
  }

  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(),section), { audience:'private', content:{} }));
  await assertSucceeds(setDoc(doc(author,privatePath), { ...status, platform: 'Multiple Platforms' }));
  await assertFails(getDoc(doc(viewer,privatePath)));
  await assertFails(setDoc(doc(viewer,privatePath), { ...status, platform: 'Other' }));
  await assertFails(setDoc(doc(author,privatePath), { ...status, platform: ['PC'] }));
  await assertSucceeds(setDoc(doc(author,privatePath), { ...status, platform: null }));
});

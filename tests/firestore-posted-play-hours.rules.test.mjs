import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before, beforeEach } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';

const local = /^(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
const root = 'apps/playprint';
const owner = 'fixture-owner', friend = 'fixture-friend', outsider = 'fixture-outsider';
const claims = { firebase: { sign_in_provider: 'password' } };
const ownerWrites = uid => env.authenticatedContext(uid, claims).firestore();
const publicPost = id => root + '/activity/' + id;
const section = category => root + '/profileSections/' + owner + '/sections/' + category;
const archivedPost = (category, id) => section(category) + '/posts/' + id;
const base = {
  authorId: owner, displayName: 'Test player', note: '', name: 'Test game',
  gameId: 'igdb:123', time: 100,
};
const review = {
  ...base, type: 'review', action: 'posted a review', score: 50, calculatedScore: 50,
  personalAdjustment: 0, finalScore: 50,
};
const completed = { ...base, type: 'status', action: 'Completed', score: 0, feedShared: false };
const dropped = { ...completed, action: 'Dropped' };
const changedAt = 123; // An exact, valid integer-millisecond fixture.
const rawHoursKeys = ['reportedHours', 'reportedHoursAt', 'completionHours', 'completionHoursTenths',
  'postedReviewHoursTenths', 'postedReviewHoursAt', 'statusHours', 'postedStatusHoursTenths',
  'postedStatusHoursAt', 'postedCompletionHoursTenths'];
const reviewReport = hours => ({ reviewHoursTenths: hours, reviewHoursUpdatedAt: changedAt });
const statusReport = hours => ({ statusHoursTenths: hours, statusHoursUpdatedAt: changedAt });
let env;

before(async () => {
  if (local) env = await initializeTestEnvironment({
    projectId: 'demo-playprint-posted-play-hours',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
beforeEach(async () => { if (env) await env.clearFirestore(); });
after(async () => { await env?.cleanup(); });

test('posted hours capability supports signed-in point reads only', { skip: !local }, async () => {
  const author = ownerWrites(owner), guest = env.unauthenticatedContext().firestore();
  const path = root + '/featureRules/postedPlayHoursV1';
  assert.equal((await assertSucceeds(getDoc(doc(author, path)))).exists(), false);
  await assertFails(getDoc(doc(guest, path)));
  await assertFails(getDocs(collection(author, root + '/featureRules')));
  await assertFails(setDoc(doc(author, path), { ready: true }));
});

test('public reviews, completed and dropped statuses support valid pairs, explicit clear and legacy omission', { skip: !local }, async () => {
  const author = ownerWrites(owner), guest = env.unauthenticatedContext().firestore();
  const records = [
    ['review-fixture', review, 'reviewHoursTenths', 'reviewHoursUpdatedAt', 1],
    ['completion-fixture', completed, 'statusHoursTenths', 'statusHoursUpdatedAt', 99990],
    ['dropped-fixture', dropped, 'statusHoursTenths', 'statusHoursUpdatedAt', 145],
  ];
  for (const [id, post, field, timestamp, value] of records) {
    const path = publicPost(id);
    await assertSucceeds(setDoc(doc(author, path), post));
    await assertSucceeds(setDoc(doc(author, path), { ...post, [field]: value, [timestamp]: changedAt }));
    const result = (await assertSucceeds(getDoc(doc(guest, path)))).data();
    assert.equal(result[field], value);
    assert.equal(result[timestamp], changedAt);
    await assertFails(setDoc(doc(ownerWrites(outsider), path), { ...post, [field]: value, [timestamp]: changedAt }));
    await assertSucceeds(setDoc(doc(author, path), { ...post, [field]: null, [timestamp]: changedAt + 1 }));
    const cleared = (await assertSucceeds(getDoc(doc(guest, path)))).data();
    assert.equal(cleared[field], null);
    assert.equal(cleared[timestamp], changedAt + 1);
    await assertSucceeds(setDoc(doc(author, path), post));
  }
});

test('shared rules reject invalid pairs, mismatched post types, and private raw hours', { skip: !local }, async () => {
  const author = ownerWrites(owner);
  const setters = [
    ['review-validation', review, 'reviewHoursTenths', 'reviewHoursUpdatedAt'],
    ['status-validation', completed, 'statusHoursTenths', 'statusHoursUpdatedAt'],
  ];
  for (const [id, post, field, timestamp] of setters) {
    const ref = doc(author, publicPost(id));
    for (const bad of [0, -1, 100000, 3.5, '42', true, { tenths: 42 }])
      await assertFails(setDoc(ref, { ...post, [field]: bad, [timestamp]: changedAt }));
    for (const bad of [0, -1, null, 1.5, '42', Date.now() + 600000])
      await assertFails(setDoc(ref, { ...post, [field]: 42, [timestamp]: bad }));
    await assertFails(setDoc(ref, { ...post, [field]: 42 }));
    await assertFails(setDoc(ref, { ...post, [field]: null }));
    await assertFails(setDoc(ref, { ...post, [timestamp]: changedAt }));
    for (const key of rawHoursKeys)
      await assertFails(setDoc(ref, { ...post, [key]: 10 }));
  }
  await assertFails(setDoc(doc(author, publicPost('review-validation')), { ...review, ...statusReport(12) }));
  await assertFails(setDoc(doc(author, publicPost('status-validation')), { ...completed, ...reviewReport(12) }));
  for (const action of ['Still playing', 'Playing regularly', 'Paused', 'Stopped']) {
    for (const value of [12, null])
      await assertFails(setDoc(doc(author, publicPost('status-validation')), { ...completed, action, ...statusReport(value) }));
  }
  // The separate owner-only activity source may still keep raw hours.
  const privatePreference = root + '/users/' + owner + '/preferences/playprint.activity.v1';
  await assertSucceeds(setDoc(doc(author, privatePreference), { value: JSON.stringify([{ completionHours: 12 }]) }));
  await assertFails(getDoc(doc(ownerWrites(outsider), privatePreference)));
});

test('archived reports obey the existing friends and private audience rules', { skip: !local }, async () => {
  const author = ownerWrites(owner), mutual = ownerWrites(friend), stranger = ownerWrites(outsider);
  await assertSucceeds(setDoc(doc(author, section('activity')), { audience: 'friends', content: {} }));
  await assertSucceeds(setDoc(doc(author, section('reviews')), { audience: 'private', content: {} }));
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, root + '/follows/' + owner + '_' + friend), { from: owner, to: friend });
    await setDoc(doc(db, root + '/follows/' + friend + '_' + owner), { from: friend, to: owner });
  });
  const activity = archivedPost('activity', owner + '%3Acompletion-fixture');
  const archivedReview = archivedPost('reviews', owner + '%3Areview-fixture');
  await assertSucceeds(setDoc(doc(author, activity), { ...dropped, ...statusReport(400) }));
  await assertSucceeds(setDoc(doc(author, archivedReview), { ...review, ...reviewReport(250) }));
  assert.equal((await assertSucceeds(getDoc(doc(mutual, activity)))).data().statusHoursTenths, 400);
  await assertFails(getDoc(doc(stranger, activity)));
  await assertFails(getDoc(doc(mutual, archivedReview)));
  await assertFails(setDoc(doc(author, activity), { ...completed, ...statusReport('400') }));
  await assertFails(setDoc(doc(author, activity), { ...completed, statusHoursTenths: 400 }));
  await assertFails(setDoc(doc(author, activity), { ...completed, action: 'Still playing', ...statusReport(null) }));
  await assertFails(setDoc(doc(author, archivedReview), { ...review, ...statusReport(250) }));
  await assertFails(setDoc(doc(author, archivedReview), { ...review, reviewHoursUpdatedAt: changedAt }));
  for (const key of rawHoursKeys) {
    await assertFails(setDoc(doc(author, activity), { ...completed, [key]: 15 }));
    await assertFails(setDoc(doc(author, archivedReview), { ...review, [key]: 15 }));
  }
  await assertSucceeds(setDoc(doc(author, archivedReview), { ...review, ...reviewReport(null) }));
  await assertSucceeds(setDoc(doc(author, section('activity')), { audience: 'private', content: {} }));
  await assertFails(getDoc(doc(mutual, activity)));
  assert.equal((await assertSucceeds(getDoc(doc(author, activity)))).data().statusHoursTenths, 400);
});

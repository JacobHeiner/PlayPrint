import test from 'node:test';
import assert from 'node:assert/strict';
import { enteredPlayHours } from '../app/domain/playtime.js';
import {
  commitReviewPlayHours,
  isReviewPlayMetadataOnlyEdit,
  reviewHoursValue,
  setReviewPlayHours,
  suggestedReviewPlayHours,
} from '../app/domain/review-playtime.js';
import { achievementSignalsForPreferenceChange } from '../app/domain/achievement-activity.js';

const root = { id: 'kept-review-id', gameId: 'igdb:11', name: 'Same title', saved: 100,
  finalScore: 82, calculatedScore: 82, overall: 82, note: 'Same review', awards: {},
  publishedLocalDate: '2026-12-08', publishedTimeZone: 'America/Denver' };
const exact = (id) => id === 'verified-old-id' ? 'igdb:11' : id;

test('suggestion takes the newest valid total for the verified edition, not another same-title edition', () => {
  const otherEdition = { ...root, gameId: 'igdb:22', saved: 999, reportedHours: 100 };
  const review = { ...root, gameId: 'verified-old-id', reportedHours: 25 };
  const completion = { gameId: 'igdb:11', status: 'Completed', time: 200, statusHours: 40 };
  const invalid = [
    { ...completion, gameId: 'igdb:22', time: 888, statusHours: 99 },
    { ...completion, status: 'Dropped', time: 888, statusHours: -88 },
    { ...completion, time: 777, statusHours: 0 },
  ];
  assert.equal(suggestedReviewPlayHours(root, [review, otherEdition], [completion, ...invalid], exact), 40);
  const edited = { ...review, reportedHours: 45, reportedHoursAt: 300 };
  assert.equal(suggestedReviewPlayHours(root, [edited, otherEdition], [completion, ...invalid], exact), 45);
  assert.equal(completion.statusHours, 40);
  const dropReport = { gameId: 'igdb:11', status: 'Dropped', time: 220, statusHours: 32, postedStatusHoursAt: 350 };
  assert.equal(suggestedReviewPlayHours(root, [edited, otherEdition], [completion, ...invalid, dropReport], exact), 32);
  assert.equal(suggestedReviewPlayHours({ name: root.name }, [review], [completion], exact), undefined);
});

test('entry is optional and explicit clear survives draft restoration without repopulating', () => {
  for (const raw of ['0', '-1', '10000', '10.099', '1e2', 'NaN'])
    assert.deepEqual(enteredPlayHours(raw), { valid: false });
  assert.deepEqual(enteredPlayHours(' 4.5 '), { valid: true, hours: 4.5 });
  assert.deepEqual(enteredPlayHours(''), { valid: true });
  const draft = { ...root, id: null };
  assert.equal(reviewHoursValue(draft, false, 25), 25);
  setReviewPlayHours(draft, undefined, undefined, 200, true);
  assert.equal(reviewHoursValue(JSON.parse(JSON.stringify(draft)), false, 25), '');
  assert.equal(reviewHoursValue(root, true, 25), '');
});

test('hours-only or combined platform/hours edits preserve the stable review and never form XP evidence', () => {
  const previous = { ...root, reportedHours: 25, reportedHoursAt: 120 };
  const edited = { ...previous, platform: 'PC' };
  setReviewPlayHours(edited, 45, previous, 300);
  assert.equal(edited.reportedHoursAt, 300);
  assert.equal(edited.saved, previous.saved);
  assert.equal(edited.finalScore, previous.finalScore);
  assert.equal(edited.gameId, previous.gameId);
  assert.equal(edited.id, previous.id);
  assert.equal(isReviewPlayMetadataOnlyEdit(edited, previous), true);
  assert.equal(isReviewPlayMetadataOnlyEdit({ ...edited, note: 'A different review' }, previous), false);
  assert.deepEqual(achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', JSON.stringify([previous]), JSON.stringify([edited]), {},
  ), []);
  const cleared = { ...previous };
  setReviewPlayHours(cleared, undefined, previous, 301);
  assert.equal(Object.hasOwn(cleared, 'reportedHours'), false);
  assert.equal(cleared.reportedHoursAt, 301);
  assert.equal(isReviewPlayMetadataOnlyEdit(cleared, previous), true);
  assert.deepEqual(achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', JSON.stringify([previous]), JSON.stringify([cleared]), {},
  ), []);
  setReviewPlayHours(cleared, 25, previous, 302);
  assert.equal(cleared.reportedHoursAt, 120);
  assert.equal(isReviewPlayMetadataOnlyEdit(cleared, previous), false);
});

test('new posts consent to the displayed total; changing unrelated review content never promotes historical private hours', () => {
  const legacy = { ...root, reportedHours: 25, reportedHoursAt: 120 };
  const unrelated = { ...legacy, note: 'Updated text' };
  commitReviewPlayHours(unrelated, 25, legacy, 300);
  assert.equal(unrelated.reportedHoursAt, 120);
  assert.equal(Object.hasOwn(unrelated, 'postedReviewHoursTenths'), false);
  assert.equal(Object.hasOwn(unrelated, 'postedReviewHoursAt'), false);

  const newReview = { ...root, id: null };
  commitReviewPlayHours(newReview, 45.2, undefined, 301);
  assert.equal(newReview.reportedHours, 45.2);
  assert.equal(newReview.postedReviewHoursTenths, 452);
  assert.equal(newReview.postedReviewHoursAt, 301);
  const blank = { ...root, id: null };
  commitReviewPlayHours(blank, undefined, undefined, 302);
  assert.equal(Object.hasOwn(blank, 'postedReviewHoursTenths'), false);
});

test('an intentional hours edit or clear updates publication intent without touching score, order or XP', () => {
  const previous = { ...root, reportedHours: 25, reportedHoursAt: 120 };
  const changed = { ...previous };
  commitReviewPlayHours(changed, 45, previous, 300);
  assert.equal(changed.postedReviewHoursTenths, 450);
  assert.equal(isReviewPlayMetadataOnlyEdit(changed, previous), true);
  assert.deepEqual(achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', JSON.stringify([previous]), JSON.stringify([changed]), {},
  ), []);
  const kept = { ...changed, note: 'Ordinary edit' };
  commitReviewPlayHours(kept, 45, changed, 301);
  assert.equal(kept.postedReviewHoursTenths, 450);
  assert.equal(kept.reportedHoursAt, 300);
  assert.equal(kept.postedReviewHoursAt, 300);
  const cleared = { ...changed };
  commitReviewPlayHours(cleared, undefined, changed, 305);
  assert.equal(Object.hasOwn(cleared, 'reportedHours'), false);
  assert.equal(cleared.postedReviewHoursTenths, null);
  assert.equal(cleared.postedReviewHoursAt, 305);
  assert.equal(isReviewPlayMetadataOnlyEdit(cleared, changed), true);
  assert.deepEqual(achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', JSON.stringify([changed]), JSON.stringify([cleared]), {},
  ), []);
  const legacyClear = { ...previous };
  commitReviewPlayHours(legacyClear, undefined, previous, 306);
  assert.equal(Object.hasOwn(legacyClear, 'postedReviewHoursTenths'), false);
  commitReviewPlayHours(cleared, undefined, {...cleared}, 307);
  assert.equal(cleared.postedReviewHoursTenths, null);
});


test('same-value deliberate reporting publishes once and advances report recency without changing XP or score', () => {
  const privateReview = { ...root, reportedHours: 25, reportedHoursAt: 120 };
  const sameInput = { ...privateReview };
  commitReviewPlayHours(sameInput, 25, privateReview, 300, true);
  assert.equal(sameInput.postedReviewHoursTenths, 250);
  assert.equal(sameInput.postedReviewHoursAt, 300);
  assert.equal(sameInput.reportedHoursAt, 300);
  assert.equal(isReviewPlayMetadataOnlyEdit(sameInput, privateReview), true);
  const readOnly = { ...sameInput, note: 'A new note, but not a report' };
  commitReviewPlayHours(readOnly, 25, sameInput, 400, false);
  assert.equal(readOnly.postedReviewHoursAt, 300);
  const reReport = { ...sameInput };
  commitReviewPlayHours(reReport, 25, sameInput, 500, true);
  assert.equal(reReport.postedReviewHoursAt, 500);
  assert.equal(isReviewPlayMetadataOnlyEdit(reReport, sameInput), true);
  assert.deepEqual(achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', JSON.stringify([sameInput]), JSON.stringify([reReport]), {},
  ), []);
});

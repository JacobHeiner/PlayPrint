import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isReviewPlayMetadataOnlyEdit } from '../app/domain/review-playtime.js';

const code = readFileSync(new URL('../app/ui/review-events.js', import.meta.url), 'utf8');
const editor = readFileSync(new URL('../app/ui/reviews.js', import.meta.url), 'utf8');
const save = code.slice(code.indexOf('function persistConfirmedReview'), code.indexOf('function tallyCalculatedScore'));
const submit = code.slice(code.indexOf("case 'submitreview':"), code.indexOf("case 'acceptscore':"));
assert.ok(save.includes('rememberPlayPlatform') && submit.includes('isReviewPlayMetadataOnlyEdit'));

function fixture(draft, prior, following = []) {
  const statements = [];
  const reviewSession = { d: structuredClone(draft), stage: 'writing' };
  const reviewLibrary = { library: prior ? [structuredClone(prior), ...structuredClone(following)] : [] };
  const context = {
    isReviewPlayMetadataOnlyEdit, reviewSession, reviewLibrary, readReviewHoursForSubmission: () => true,
    storeScoreValues: () => statements.push('score'),
    persist: preserve => { statements.push(['persist', preserve]); return true; },
    gameKey: review => review.gameId,
    rememberPlayPlatform: (id, platform) => statements.push(['remember', id, platform]),
    writePref: (key, field) => statements.push([key, field]),
    sync: () => {}, window: { scrollTo() {} }, localCalendarStamp: () => null,
    complete: () => { statements.push('required-ratings'); return true; },
    score: () => 75,
    resolveReviewGame: (name, id) => { statements.push('title-resolved'); return { name, id }; },
    canonical: name => name.toLowerCase(),
    setTimeout: () => {}, matchMedia: () => ({ matches: true }),
  };
  const scenario = new Function(...Object.keys(context), save + `;return {
    save: persistConfirmedReview,
    clickSubmit() { switch ('submitreview') { ${submit} } }
  }`)(...Object.values(context));
  return { ...scenario, statements, reviewSession, reviewLibrary };
}

const prior = {
  id: 'review-1', gameId: 'game-01', name: 'A Legend', saved: 443, overall: 4,
  personalAdjustment: 6, finalScore: 81, calculatedScore: 75,
  publishedLocalDate: '2026-01-01', publishedTimeZone: 'UTC',
};

test('the writing editor offers an optional platform between existing spoiler and Submit controls', () => {
  const writing = editor.slice(editor.indexOf('export function writing()'), editor.indexOf('export function saveDraft()'));
  assert.match(writing, /platformSelector\(gameKey\(reviewSession.d\), reviewSession.d.platform, 'Played on\.\.\.'\)/);
  assert.ok(writing.indexOf('data-review-spoiler') < writing.indexOf('data-review-platform-host'));
  assert.ok(writing.indexOf('data-review-platform-host') < writing.indexOf('reviewHoursField()'));
  assert.ok(writing.indexOf('reviewHoursField()') < writing.indexOf("btn('submitreview'"));
  assert.equal((writing.match(/data-review-hours type=/g) || []).length, 1);
  assert.match(writing, /aria-describedby="reviewHoursVisibility"/);
  assert.match(writing, /Hours follow your review’s visibility/);
  assert.match(editor, /const suggestedPlatform = suggestedPlayPlatform\(gameKey\(reviewSession.d\)\)/);
  assert.match(editor, /reviewSession.d.platform = platform \?\? null;\s*saveDraft\(\);/);
});

test('editing only the platform keeps the original ID, edition, score and publication time', () => {
  const f = fixture({ ...prior, platform: 'Multiple Platforms' }, prior);
  f.clickSubmit();
  assert.equal(f.reviewSession.stage, 'summary');
  assert.deepEqual(f.reviewLibrary.library, [{ ...prior, platform: 'Multiple Platforms' }]);
  assert.deepEqual(f.statements, [
    ['persist', true], ['remember', 'game-01', 'Multiple Platforms'], ['playprint.draft.v1', null],
  ]);
});

test('clearing a saved optional platform differs from an untouched legacy record', () => {
  const f = fixture({ ...prior, platform: null }, { ...prior, platform: 'PC' });
  f.clickSubmit();
  assert.deepEqual(f.reviewLibrary.library, [{ ...prior, platform: null }]);
  assert.ok(f.statements.some(call => Array.isArray(call) && call[0] === 'remember' && call[2] === undefined));

  const legacy = fixture(prior, prior);
  legacy.save();
  assert.equal(Object.hasOwn(legacy.reviewLibrary.library[0], 'platform'), false);
  assert.equal(legacy.statements.some(call => call[0] === 'remember'), false);
});

test('new reviews still take the full scoring path; clearing a suggestion does not create an empty label', () => {
  const fresh = { ...prior, id: 'new-review', gameId: 'igdb:234', platform: 'Other' };
  const selected = fixture(fresh);
  selected.clickSubmit();
  assert.equal(selected.reviewSession.stage, 'calculating');
  selected.save();
  assert.equal(selected.reviewLibrary.library[0].platform, 'Other');
  assert.ok(selected.statements.some(call => Array.isArray(call) && call[0] === 'remember' && call[1] === 'igdb:234'));
  const cleared = fixture({ ...fresh, platform: null });
  cleared.save();
  assert.equal(Object.hasOwn(cleared.reviewLibrary.library[0], 'platform'), false);
  assert.deepEqual(cleared.statements.find(call => call[0] === 'remember'), ['remember', 'igdb:234', undefined]);
});

test('a simultaneous score or written-review change is not treated as a platform-only edit', () => {
  assert.equal(isReviewPlayMetadataOnlyEdit({ ...prior, platform: 'PC', finalScore: 72 }, prior), false);
  assert.equal(isReviewPlayMetadataOnlyEdit({ ...prior, platform: 'PC', note: 'Fresh text' }, prior), false);
  const f = fixture({ ...prior, platform: 'PC', note: 'Fresh text' }, prior);
  f.clickSubmit();
  assert.equal(f.reviewSession.d.gameId, 'game-01');
  assert.ok(!f.statements.includes('title-resolved'));
});

test('editing hours on an older review does not reorder the latest review for the same edition', () => {
  const recent = { ...prior, id: 'review-2', saved: 444, finalScore: 92, reportedHours: 55 };
  const f = fixture({ ...prior, reportedHours: 40, reportedHoursAt: 600 }, prior, [recent]);
  f.clickSubmit();
  assert.equal(f.reviewSession.stage, 'summary');
  assert.deepEqual(f.reviewLibrary.library.map(row => row.id), ['review-1','review-2']);
  assert.equal(f.reviewLibrary.library[0].reportedHours, 40);
  assert.equal(f.reviewLibrary.library[1].finalScore, 92);
  assert.ok(!f.statements.includes('score'));
});

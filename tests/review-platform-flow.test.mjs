import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isPlatformOnlyReviewEdit } from '../app/state/review-library.js';

const code = readFileSync(new URL('../app/ui/review-events.js', import.meta.url), 'utf8');
const editor = readFileSync(new URL('../app/ui/reviews.js', import.meta.url), 'utf8');
const save = code.slice(code.indexOf('function persistConfirmedReview'), code.indexOf('function tallyCalculatedScore'));
const submit = code.slice(code.indexOf("case 'submitreview':"), code.indexOf("case 'acceptscore':"));
assert.ok(save.includes('rememberPlayPlatform') && submit.includes('isPlatformOnlyReviewEdit'));

function fixture(draft, prior) {
  const statements = [];
  const reviewSession = { d: structuredClone(draft), stage: 'writing' };
  const reviewLibrary = { library: prior ? [structuredClone(prior)] : [] };
  const context = {
    isPlatformOnlyReviewEdit, reviewSession, reviewLibrary,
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
  assert.ok(writing.indexOf('data-review-platform-host') < writing.indexOf("btn('submitreview'"));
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
  assert.equal(isPlatformOnlyReviewEdit({ ...prior, platform: 'PC', finalScore: 72 }, prior), false);
  assert.equal(isPlatformOnlyReviewEdit({ ...prior, platform: 'PC', note: 'Fresh text' }, prior), false);
  const f = fixture({ ...prior, platform: 'PC', note: 'Fresh text' }, prior);
  f.clickSubmit();
  assert.equal(f.reviewSession.d.gameId, 'game-01');
  assert.ok(!f.statements.includes('title-resolved'));
});

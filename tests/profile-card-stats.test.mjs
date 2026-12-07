import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyAchievementState } from '../app/domain/achievement-engine.js';
import { profileCardStats } from '../app/domain/profile-card-stats.js';

test('profile card displays real scored review metrics and counts completed achievement families once', () => {
  const state = emptyAchievementState();
  state.earned['achievement-1'] = { earnedAt: 1, tiers: [1, 2], legacy: false };
  state.earned['achievement-45'] = { earnedAt: 1, tiers: [], legacy: false };
  state.earned['achievement-64'] = { earnedAt: 1, verifiedAt: 1, tiers: [], legacy: true };
  assert.deepEqual(profileCardStats([82, 88, null], true, true, state).map(stat => stat.value), ['3', '85.0', '2']);
});

test('profile card hides private metrics; unavailable achievements are not misrepresented as zero', () => {
  const state = emptyAchievementState();
  state.earned['achievement-1'] = { earnedAt: 1, tiers: [1], legacy: false };
  assert.deepEqual(profileCardStats([100], false, false, state).map(stat => stat.value), ['Private', 'Private', 'Private']);
  assert.deepEqual(profileCardStats([null, NaN], true, true, null).map(stat => stat.value), ['2', 'N/A', 'N/A']);
  assert.deepEqual(profileCardStats([], true, true, emptyAchievementState()).map(stat => stat.value), ['0', 'N/A', '0']);
});

test('profile share card retains scan/export and draws its centered name without an invented handle', () => {
  const source = readFileSync(new URL('../src/ui/profile.ts', import.meta.url), 'utf8');
  const card = source.slice(source.indexOf('async function ppProfileCard'), source.indexOf('function ppProfileToast'));
  assert.match(card, /const scale = 1\.65/);
  assert.match(card, /fillText\(name, 600, 870, 1020\)/);
  assert.doesNotMatch(card, /(?:const username|fillText\(username)/);
  assert.match(card, /profileQrSvg\(ppProfileLink\(uid\)/);
  assert.match(card, /'image\/png'/);
  assert.match(source, /class="ppCardClose"[^>]+><svg /);
  for (const action of ['share', 'link', 'download']) assert.match(source, new RegExp('data-card-' + action));
});

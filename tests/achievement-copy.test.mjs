import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { achievementCatalog, achievementsById } from '../app/domain/achievement-catalog.js';
import { emptyAchievementState } from '../app/domain/achievement-engine.js';
import { achievementRequirementFor, buildAchievementCards } from '../app/domain/achievement-presentation.js';

test('description rewrite preserves the approved catalog fields other than copy', () => {
  const mechanics = achievementCatalog.map(({ requirement, ...rest }) => rest);
  const digest = createHash('sha256').update(JSON.stringify(mechanics)).digest('hex');
  // Baseline: approved V6.12.7 catalog, excluding only its player-facing description strings.
  assert.equal(digest, 'c006a21d23bd05af1b4457b853816d4472597703efe907752f3c5b4395eb56b8');
});

test('every card and medal tier uses concise player-facing descriptions', () => {
  const state = emptyAchievementState();
  for (const item of achievementCatalog) {
    state.earned[item.id] = {
      earnedAt: 1, legacy: item.legacy, ...(item.legacy ? { verifiedAt: 1 } : {}),
      tiers: item.milestones?.map((_, index) => index + 1) || [],
    };
  }
  const cards = buildAchievementCards(state, 'completed');
  const noInternalCopy = /firebase|configur|creator|qualifying|validation|deduplic|base completion|exclude the user|—/i;
  for (const item of achievementCatalog) {
    assert.ok(item.requirement.length <= 120, item.name);
    assert.doesNotMatch(item.requirement, noInternalCopy);
    const related = cards.filter(card => card.achievementId === item.id);
    assert.equal(related.length, item.milestones?.length || 1);
    for (const card of related) {
      assert.equal(card.requirement, achievementRequirementFor(item, card.tier));
      assert.ok(card.requirement.length <= 120, card.name);
      assert.doesNotMatch(card.requirement, noInternalCopy);
    }
  }
  assert.equal(achievementRequirementFor(achievementsById.get('achievement-5'), 1), 'Leave 1 comment on other players’ posts');
  assert.equal(achievementRequirementFor(achievementsById.get('achievement-5'), 2), 'Leave 5 comments on other players’ posts');
  assert.equal(achievementRequirementFor(achievementsById.get('achievement-45')), 'Review a game fewer than five other players have reviewed');
  assert.equal(achievementRequirementFor(achievementsById.get('achievement-57')), 'Try to submit a review before rating every required category');
});

test('locked hidden or unverified legacy medals do not reveal the new descriptions', () => {
  const state = emptyAchievementState();
  state.earned['achievement-64'] = { earnedAt: 1, tiers: [], legacy: true };
  const cards = buildAchievementCards(state, 'all');
  assert.ok(cards.some(card => card.kind === 'hiddenPlaceholder'));
  assert.ok(cards.filter(card => card.kind === 'hiddenPlaceholder').every(card => !card.requirement));
  for (const id of ['achievement-57', 'achievement-63', 'achievement-64']) {
    assert.ok(!cards.some(card => card.achievementId === id));
  }
  state.earned['achievement-64'].verifiedAt = 1;
  assert.equal(buildAchievementCards(state, 'all').find(card => card.achievementId === 'achievement-64')?.requirement,
    'Helped get PlayPrint started as an early member');
});

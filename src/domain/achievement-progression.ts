import type { AchievementDefinition } from './achievement-catalog.js';

export const baseActivityXP = {
  uniqueReviewedGame: 50,
  uniqueCompletedGame: 25,
  qualifyingJournalEntry: 10,
} as const;

export const levelTwoXP = 500;
export const levelAdvanceStepXP = 100;

export interface PlayerLevelProgress {
  level: number;
  lifetimeXP: number;
  xpTowardNextLevel: number;
  xpRequiredForNextLevel: number;
  remainingXP: number;
  progressPercent: number;
}

export function totalXPForLevel(level: number): number {
  const normalized = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const previousLevels = normalized - 1;
  return levelTwoXP * previousLevels + (levelAdvanceStepXP / 2) * previousLevels * (previousLevels - 1);
}

export function xpForNextLevel(level: number): number {
  const normalized = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return levelTwoXP + levelAdvanceStepXP * (normalized - 1);
}

export function playerLevelProgress(totalXP: number): PlayerLevelProgress {
  const lifetimeXP = Math.max(0, Math.floor(Number.isFinite(totalXP) ? totalXP : 0));
  const offset = Math.max(0, Math.floor((-9 + Math.sqrt(81 + (4 * lifetimeXP) / (levelAdvanceStepXP / 2))) / 2));
  let level = offset + 1;
  while (level > 1 && lifetimeXP < totalXPForLevel(level)) level -= 1;
  while (lifetimeXP >= totalXPForLevel(level + 1)) level += 1;
  const xpTowardNextLevel = lifetimeXP - totalXPForLevel(level);
  const xpRequiredForNextLevel = xpForNextLevel(level);
  return {
    level,
    lifetimeXP,
    xpTowardNextLevel,
    xpRequiredForNextLevel,
    remainingXP: xpRequiredForNextLevel - xpTowardNextLevel,
    progressPercent: xpTowardNextLevel / xpRequiredForNextLevel * 100,
  };
}

export interface AchievementMilestoneAward {
  achievementId: string;
  tier: number;
  rewardId: string;
  xp: number;
}

export function newlyReachedMilestones(
  definition: AchievementDefinition,
  previousProgress: number,
  nextProgress: number,
  sourceEventId: string,
): AchievementMilestoneAward[] {
  if (!definition.milestones || !Number.isFinite(nextProgress)) return [];
  const before = Math.max(0, previousProgress);
  const after = Math.max(before, nextProgress);
  return definition.milestones.flatMap((milestone, index) =>
    before < milestone.count && after >= milestone.count
      ? [{
          achievementId: definition.id,
          tier: index + 1,
          rewardId: `achievement:${definition.id}:tier:${index + 1}`,
          xp: milestone.xp,
        }]
      : [],
  );
}

export interface XPReward {
  rewardId: string;
  xp: number;
  source: 'activity' | 'achievement' | 'collection' | 'legacy';
  achievementId?: string;
  tier?: number;
}

export function applyXPRewards(
  lifetimeXP: number,
  previouslyAwarded: ReadonlySet<string>,
  rewards: readonly XPReward[],
) {
  const applied: XPReward[] = [];
  const seen = new Set(previouslyAwarded);
  for (const reward of rewards) {
    if (!reward.rewardId || seen.has(reward.rewardId) || reward.source === 'legacy' || reward.xp <= 0) continue;
    seen.add(reward.rewardId);
    applied.push(reward);
  }
  const xpAdded = applied.reduce((sum, reward) => sum + reward.xp, 0);
  return {
    lifetimeXP: Math.max(0, Math.floor(lifetimeXP)) + xpAdded,
    xpAdded,
    rewards: applied,
    newlyAwardedIds: applied.map(reward => reward.rewardId),
  };
}

export function collectionBonusRewards(familiesEarned: number, previouslyAwarded: ReadonlySet<string>) {
  const families = Math.max(0, Math.floor(familiesEarned));
  return [10, 20, 30, 40, 50, 59].flatMap(threshold => {
    const rewardId = `collection:${threshold}`;
    if (families < threshold || previouslyAwarded.has(rewardId)) return [];
    const xp = threshold === 10 ? 250 : threshold === 20 ? 500 : threshold === 30 ? 1000 :
      threshold === 40 ? 2500 : threshold === 50 ? 5000 : 10000;
    return [{ rewardId, xp, source: 'collection' as const }];
  });
}

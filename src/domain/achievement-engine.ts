import { achievementsById, achievementsByProgressKey, collectionBonusMilestones } from './achievement-catalog.js';
import { playerLevelProgress, type XPReward } from './achievement-progression.js';

export interface EarnedAchievement {
  earnedAt: number;
  tiers: number[];
  legacy: boolean;
  /** Present only on records approved by a future trusted legacy-award path. */
  verifiedAt?: number;
}

export interface AchievementMigrationState {
  version: number;
  status: 'notStarted' | 'running' | 'complete';
  source?: string;
  cursor?: string;
  completedAt?: number;
}

export interface AchievementAccountState {
  schemaVersion: 1;
  revision: number;
  lifetimeXP: number;
  progress: Record<string, number>;
  earned: Record<string, EarnedAchievement>;
  collectionBonuses: Record<string, boolean>;
  migration: AchievementMigrationState;
}

export interface AchievementActivitySignal {
  id: string;
  progress?: Record<string, number>;
  unlock?: string[];
  baseRewards?: number;
  occurredAt: number;
  retroactive?: boolean;
  groupId?: string;
  details?: Record<string, unknown>;
}

export interface AchievementUnlockEvent {
  id: string;
  achievementId: string;
  tier?: number;
  xp: number;
  retroactive: boolean;
}

export interface AchievementReduction {
  state: AchievementAccountState;
  rewards: XPReward[];
  unlocks: AchievementUnlockEvent[];
}

export function emptyAchievementState(): AchievementAccountState {
  return {
    schemaVersion: 1,
    revision: 0,
    lifetimeXP: 0,
    progress: {},
    earned: {},
    collectionBonuses: {},
    migration: { version: 1, status: 'notStarted' },
  };
}

function validTime(value: number) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : Date.now();
}

export function reduceAchievementActivity(
  current: AchievementAccountState,
  signal: AchievementActivitySignal,
): AchievementReduction {
  const state: AchievementAccountState = {
    ...current,
    revision: current.revision + 1,
    progress: { ...current.progress },
    earned: Object.fromEntries(Object.entries(current.earned).map(([id, value]) => [id, { ...value, tiers: [...value.tiers] }])),
    collectionBonuses: { ...current.collectionBonuses },
  };
  const rewards: XPReward[] = [];
  const unlocks: AchievementUnlockEvent[] = [];
  const time = validTime(signal.occurredAt);

  for (const [key, rawIncrement] of Object.entries(signal.progress || {})) {
    const increment = Math.max(0, Math.floor(rawIncrement));
    if (!increment) continue;
    const definition = achievementsByProgressKey.get(key);
    if (!definition?.milestones) continue;
    const before = Math.max(0, state.progress[key] || 0);
    const after = before + increment;
    state.progress[key] = after;
    definition.milestones.forEach((milestone, index) => {
      const tier = index + 1;
      if (before >= milestone.count || after < milestone.count) return;
      const earned = state.earned[definition.id] || { earnedAt: time, tiers: [], legacy: false };
      if (earned.tiers.includes(tier)) return;
      earned.earnedAt = earned.earnedAt || time;
      earned.tiers.push(tier);
      earned.tiers.sort((a, b) => a - b);
      state.earned[definition.id] = earned;
      const rewardId = `achievement:${definition.id}:tier:${tier}`;
      rewards.push({ rewardId, xp: milestone.xp, source: 'achievement', achievementId: definition.id, tier });
      unlocks.push({ id: rewardId, achievementId: definition.id, tier, xp: milestone.xp, retroactive: signal.retroactive === true });
    });
  }

  for (const id of new Set(signal.unlock || [])) {
    const definition = achievementsById.get(id);
    if (!definition || definition.legacy || state.earned[id]) continue;
    state.earned[id] = { earnedAt: time, tiers: [], legacy: definition.legacy };
    if (definition.xp > 0) {
      const rewardId = `achievement:${id}`;
      rewards.push({ rewardId, xp: definition.xp, source: 'achievement', achievementId: id });
      unlocks.push({ id: rewardId, achievementId: id, xp: definition.xp, retroactive: signal.retroactive === true });
    } else {
      unlocks.push({ id: `legacy:${id}`, achievementId: id, xp: 0, retroactive: signal.retroactive === true });
    }
  }

  const earnedNonlegacyFamilies = Object.entries(state.earned)
    .filter(([id, earned]) => !earned.legacy && achievementsById.has(id) && !achievementsById.get(id)?.legacy).length;
  for (const milestone of collectionBonusMilestones) {
    const key = String(milestone.families);
    if (earnedNonlegacyFamilies < milestone.families || state.collectionBonuses[key]) continue;
    state.collectionBonuses[key] = true;
    const rewardId = `collection:${milestone.families}`;
    rewards.push({ rewardId, xp: milestone.xp, source: 'collection' });
  }

  if (signal.baseRewards && signal.baseRewards > 0) {
    rewards.push({ rewardId: `activity:${signal.id}`, xp: Math.floor(signal.baseRewards), source: 'activity' });
  }

  state.lifetimeXP += rewards.reduce((total, reward) => total + reward.xp, 0);
  return { state, rewards, unlocks };
}

export function achievementStateWithMigration(
  state: AchievementAccountState,
  migration: AchievementMigrationState,
): AchievementAccountState {
  return { ...state, migration: { ...migration } };
}

export function playerLevelFromAchievementState(state: AchievementAccountState) {
  return playerLevelProgress(state.lifetimeXP);
}

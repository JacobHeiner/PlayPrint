import { achievementsById, achievementsByProgressKey, collectionBonusMilestones } from './achievement-catalog.js';
import { playerLevelProgress, type XPReward } from './achievement-progression.js';
import { isLegacyAchievementEligible, type LegacyAchievementId } from './achievement-release.js';

export interface EarnedAchievement {
  earnedAt: number;
  tiers: number[];
  legacy: boolean;
  /** Present only on records emitted by the registration eligibility evaluator. */
  verifiedAt?: number;
}

export interface AchievementMigrationState {
  version: number;
  status: 'notStarted' | 'running' | 'complete';
  source?: string;
  cursor?: string;
  sourceHash?: string;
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
  dimensions?: { genres: string[]; platforms: string[]; decades: number[]; releaseYears: number[]; releaseDateRange?: { earliest: string; latest: string } };
  metadataGroups?: Record<string, number>;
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
  uniqueDimensions?: { genres?: string[]; platforms?: string[]; decades?: number[]; releaseYears?: number[]; releaseDates?: string[] };
  metadataGroup?: { type: 'franchise' | 'developer'; identity: string; gameId: string };
  legacyAward?: { achievementId: LegacyAchievementId; registeredAt: number };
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
    dimensions: { genres: [], platforms: [], decades: [], releaseYears: [] },
    metadataGroups: {},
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
    dimensions: {
      genres: [...(current.dimensions?.genres || [])],
      platforms: [...(current.dimensions?.platforms || [])],
      decades: [...(current.dimensions?.decades || [])],
      releaseYears: [...(current.dimensions?.releaseYears || [])],
      ...(current.dimensions?.releaseDateRange ? { releaseDateRange: { ...current.dimensions.releaseDateRange } } : {}),
    },
    metadataGroups: { ...(current.metadataGroups || {}) },
  };
  const rewards: XPReward[] = [];
  const unlocks: AchievementUnlockEvent[] = [];
  const time = validTime(signal.occurredAt);

  const dimensionProgress: Array<[string, string[], string[]]> = [
    ['achievement-9', state.dimensions!.genres, signal.uniqueDimensions?.genres || []],
    ['achievement-10', state.dimensions!.platforms, signal.uniqueDimensions?.platforms || []],
    ['achievement-11', state.dimensions!.decades.map(String), (signal.uniqueDimensions?.decades || []).map(String)],
  ];
  for (const [progressKey, prior, incoming] of dimensionProgress) {
    const normalized = new Set(prior);
    for (const value of incoming) {
      const key = String(value).trim().normalize('NFKC').toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
      if (key) normalized.add(key);
    }
    const definition = achievementsByProgressKey.get(progressKey)!;
    if (progressKey === 'achievement-9') state.dimensions!.genres = [...normalized].sort();
    else if (progressKey === 'achievement-10') state.dimensions!.platforms = [...normalized].sort();
    else state.dimensions!.decades = [...normalized].map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    const before = Math.max(0, Math.floor(state.progress[progressKey] || 0));
    const count = normalized.size;
    if (count > before) state.progress[progressKey] = count;
    for (let index = 0; index < (definition.milestones || []).length; index += 1) {
      const milestone = definition.milestones![index];
      const tier = index + 1;
      if (count < milestone.count || state.earned[definition.id]?.tiers.includes(tier)) continue;
      const earned = state.earned[definition.id] || { earnedAt: time, tiers: [], legacy: false };
      earned.tiers.push(tier);
      earned.tiers.sort((a, b) => a - b);
      state.earned[definition.id] = earned;
      const rewardId = `achievement:${definition.id}:tier:${tier}`;
      rewards.push({ rewardId, xp: milestone.xp, source: 'achievement', achievementId: definition.id, tier });
      unlocks.push({ id: rewardId, achievementId: definition.id, tier, xp: milestone.xp, retroactive: signal.retroactive === true });
    }
  }

  const years = new Set(state.dimensions!.releaseYears);
  for (const raw of signal.uniqueDimensions?.releaseYears || []) {
    const year = Math.floor(raw);
    if (year >= 1 && year <= 9999) years.add(year);
  }
  state.dimensions!.releaseYears = [...years].sort((a, b) => a - b);
  const releaseDates = new Set<string>();
  for (const raw of signal.uniqueDimensions?.releaseDates || []) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(raw + 'T00:00:00Z')) &&
        new Date(raw + 'T00:00:00Z').toISOString().slice(0, 10) === raw) releaseDates.add(raw);
  }
  const priorRange = state.dimensions!.releaseDateRange;
  if (priorRange?.earliest) releaseDates.add(priorRange.earliest);
  if (priorRange?.latest) releaseDates.add(priorRange.latest);
  const sortedDates = [...releaseDates].sort();
  if (sortedDates.length) state.dimensions!.releaseDateRange = { earliest: sortedDates[0], latest: sortedDates.at(-1)! };
  const dimensionUnlocks: string[] = [];
  if (state.dimensions!.decades.length >= 5) dimensionUnlocks.push('achievement-39');
  if (state.dimensions!.genres.length >= 10) dimensionUnlocks.push('achievement-40');
  const safelySeparatedDates = sortedDates.some((earlier, index) => sortedDates.slice(index + 1).some(later => {
    const threshold = new Date(earlier + 'T00:00:00Z');
    threshold.setUTCFullYear(threshold.getUTCFullYear() + 30);
    return Date.parse(later + 'T00:00:00Z') >= threshold.getTime();
  }));
  if (safelySeparatedDates || (state.dimensions!.releaseYears.length >= 2 &&
      state.dimensions!.releaseYears.at(-1)! - state.dimensions!.releaseYears[0] >= 30))
    dimensionUnlocks.push('achievement-41');

  if (signal.metadataGroup?.identity && signal.metadataGroup.gameId) {
    const groupKey = `${signal.metadataGroup.type}:${signal.metadataGroup.identity}`;
    const groups = state.metadataGroups || (state.metadataGroups = {});
    const next = (groups[groupKey] || 0) + 1;
    groups[groupKey] = next;
    if (signal.metadataGroup.type === 'franchise' && next >= 5) dimensionUnlocks.push('achievement-42');
    if (signal.metadataGroup.type === 'developer' && next >= 10) dimensionUnlocks.push('achievement-43');
  }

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

  for (const id of new Set([...(signal.unlock || []), ...dimensionUnlocks])) {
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

  if (signal.legacyAward && isLegacyAchievementEligible(signal.legacyAward.achievementId, signal.legacyAward.registeredAt)) {
    const id = signal.legacyAward.achievementId;
    const definition = achievementsById.get(id);
    if (definition?.legacy && !state.earned[id]) {
      state.earned[id] = { earnedAt: time, tiers: [], legacy: true, verifiedAt: time };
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

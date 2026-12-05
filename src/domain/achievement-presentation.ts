import { achievementCatalog, achievementsById } from './achievement-catalog.js';
import type { AchievementAccountState, EarnedAchievement } from './achievement-engine.js';

export type AchievementFilter = 'all' | 'inProgress' | 'completed';

export interface AchievementCardModel {
  key: string;
  kind: 'progress' | 'completed' | 'hiddenPlaceholder' | 'mysterious';
  achievementId?: string;
  tier?: number;
  earnedTier?: number;
  name: string;
  artworkPath?: string;
  badgeShape?: string;
  requirement: string;
  xp?: number;
  progress?: number;
  target?: number;
  remaining?: number;
  completedAt?: number;
  rarity?: number;
}

/** Completion is measured against the next milestone displayed on the card. */
export function achievementCardProgressPercent(card: AchievementCardModel): number {
  if (card.kind !== 'progress' || !Number.isFinite(card.target) || (card.target || 0) <= 0) return 0;
  return Math.max(0, Math.min(100, (card.progress || 0) / card.target! * 100));
}

export interface PublicAchievementSnapshot {
  schemaVersion: 1;
  lifetimeXP: number;
  progress: Record<string, number>;
  earned: Record<string, EarnedAchievement>;
  rarity?: Record<string, { percent: number; sampleSize: number; calculatedAt: number }>;
}

export function avatarRingGeometry(progressPercent: number) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const arc = circumference * (5 / 6);
  const percent = Math.max(0, Math.min(100, Number.isFinite(progressPercent) ? progressPercent : 0));
  return {
    circumference,
    visibleArc: arc,
    fillLength: arc * percent / 100,
    remainingLength: circumference - arc * percent / 100,
    rotationDegrees: 120,
    percent,
  };
}

function earnedTiers(state: AchievementAccountState, id: string): (number | undefined)[] {
  const definition = achievementsById.get(id);
  const earned = state.earned[id];
  if (!definition || !earned) return [];
  if (definition.legacy && !Number.isFinite((earned as EarnedAchievement & { verifiedAt?: number }).verifiedAt)) return [];
  if (!definition.milestones) return [undefined];
  return [...new Set(earned.tiers)]
    .filter(tier => Number.isInteger(tier) && tier > 0 && tier <= definition.milestones!.length)
    .sort((a, b) => a - b);
}

function countRequirement(id: string, name: string, count: number) {
  const n = count.toLocaleString();
  const templates: Record<string, string> = {
    'achievement-1': `Review ${n} unique ${count === 1 ? 'game' : 'games'}`,
    'achievement-2': `Publish ${n} written ${count === 1 ? 'review' : 'reviews'}`,
    'achievement-3': `React to ${n} unique ${count === 1 ? 'post' : 'posts'}`,
    'achievement-4': `Receive ${n} unique ${count === 1 ? 'reaction' : 'reactions'}`,
    'achievement-5': `Publish ${n} qualifying ${count === 1 ? 'comment' : 'comments'}`,
    'achievement-6': `Receive ${n} qualifying ${count === 1 ? 'comment' : 'comments'}`,
    'achievement-7': `Add ${n} unique ${count === 1 ? 'friend' : 'friends'}`,
    'achievement-8': `Receive ${n} unique ${count === 1 ? 'follower' : 'followers'}`,
    'achievement-9': `Review games across ${n} different ${count === 1 ? 'genre' : 'genres'}`,
    'achievement-10': `Review games across ${n} different ${count === 1 ? 'platform' : 'platforms'}`,
    'achievement-11': `Review games from ${n} different ${count === 1 ? 'release decade' : 'release decades'}`,
    'achievement-12': `Review ${n} unique indie ${count === 1 ? 'game' : 'games'}`,
    'achievement-13': `Review ${n} unique ${count === 1 ? 'game' : 'games'} released at least 20 years ago`,
    'achievement-14': `Complete ${n} unique ${count === 1 ? 'game' : 'games'} previously added to the backlog`,
    'achievement-15': `Add ${n} unique ${count === 1 ? 'game' : 'games'} to GameShelf`,
    'achievement-16': `Mark ${n} unique ${count === 1 ? 'game' : 'games'} as completed`,
    'achievement-17': `Add ${n} unique ${count === 1 ? 'game' : 'games'} to the backlog`,
    'achievement-18': `Publish ${n} qualifying journal ${count === 1 ? 'entry' : 'entries'}`,
    'achievement-19': `Create and save ${n} unique custom tier ${count === 1 ? 'list' : 'lists'}`,
  };
  return templates[id] || `${name} ${n}`;
}

function earnedRequirement(id: string, tier: number | undefined) {
  const definition = achievementsById.get(id)!;
  if (tier === undefined || !definition.milestones) return definition.requirement.replace(/\.$/, '');
  return countRequirement(id, definition.name, definition.milestones[tier - 1].count);
}

function rarityValue(rarity: PublicAchievementSnapshot['rarity'], key: string) {
  const item = rarity?.[key];
  if (!item || !Number.isFinite(item.percent) || item.percent <= 0 || item.percent > 100 ||
      !Number.isFinite(item.sampleSize) || item.sampleSize <= 0 || !Number.isFinite(item.calculatedAt)) return undefined;
  return item.percent;
}

export function buildAchievementCards(
  state: AchievementAccountState,
  filter: AchievementFilter,
  rarity: PublicAchievementSnapshot['rarity'] = {},
): AchievementCardModel[] {
  const cards: AchievementCardModel[] = [];
  for (const definition of achievementCatalog) {
    const tiers = earnedTiers(state, definition.id);
    const earned = state.earned[definition.id];
    if (definition.visibility === 'superSecret' && !tiers.length) continue;
    if (filter === 'completed') {
      for (const tier of tiers) {
        const safeRarity = rarityValue(rarity, tier === undefined ? definition.id : `${definition.id}:tier:${tier}`);
        cards.push({
          key: tier === undefined ? definition.id : `${definition.id}:tier:${tier}`,
          kind: 'completed', achievementId: definition.id, ...(tier === undefined ? {} : { tier }),
          name: definition.name, artworkPath: definition.artworkPath,
          badgeShape: definition.badgeShape,
          requirement: earnedRequirement(definition.id, tier), completedAt: earned?.earnedAt, rarity: safeRarity,
        });
      }
      continue;
    }
    const isTiered = !!definition.milestones;
    const nextTierIndex = isTiered ? definition.milestones!.findIndex((_, index) => !tiers.includes(index + 1)) : -1;
    const complete = isTiered ? nextTierIndex < 0 : !!tiers.length;
    if (filter === 'inProgress') {
      if (definition.visibility === 'hidden' || definition.visibility === 'superSecret' || complete) continue;
      if (definition.visibility === 'mysterious') {
        cards.push({ key: definition.id, kind: 'mysterious', achievementId: definition.id, name: definition.name, requirement: definition.hint || '' });
        continue;
      }
    }
    if (tiers.length && filter === 'all') {
      for (const tier of tiers) cards.push({
        key: `${definition.id}:tier:${tier ?? 1}`, kind: 'completed', achievementId: definition.id,
        ...(tier === undefined ? {} : { tier }), name: definition.name, artworkPath: definition.artworkPath,
        badgeShape: definition.badgeShape,
        requirement: earnedRequirement(definition.id, tier), completedAt: earned?.earnedAt,
        rarity: rarityValue(rarity, tier === undefined ? definition.id : `${definition.id}:tier:${tier}`),
      });
    }
    if (isTiered && !complete && definition.visibility === 'visible') {
      const milestone = definition.milestones![nextTierIndex];
      const count = Math.max(0, Math.floor(state.progress[definition.progressKey] || 0));
      cards.push({
        key: `${definition.id}:progress`, kind: 'progress', achievementId: definition.id,
        name: definition.name,
        ...(tiers.length ? { artworkPath: definition.artworkPath, earnedTier: tiers[tiers.length - 1] } : {}),
        badgeShape: definition.badgeShape,
        requirement: countRequirement(definition.id, definition.name, milestone.count),
        xp: milestone.xp, progress: Math.min(count, milestone.count), target: milestone.count,
        remaining: Math.max(0, milestone.count - count),
      });
    } else if (!isTiered && !tiers.length && definition.visibility === 'visible') {
      cards.push({
        key: `${definition.id}:progress`, kind: 'progress', achievementId: definition.id,
        name: definition.name, badgeShape: definition.badgeShape, requirement: definition.requirement,
        xp: definition.xp, progress: 0, target: 1, remaining: 1,
      });
    }
    if (filter === 'all' && definition.visibility === 'mysterious' && !tiers.length) {
      cards.push({ key: definition.id, kind: 'mysterious', achievementId: definition.id, name: definition.name, requirement: definition.hint || '' });
    }
  }
  if (filter === 'all') {
    const hiddenUnowned = achievementCatalog.filter(definition => definition.visibility === 'hidden' && !earnedTiers(state, definition.id).length);
    for (let index = 0; index < hiddenUnowned.length; index += 1) {
      cards.push({ key: `hidden-placeholder:${index}`, kind: 'hiddenPlaceholder', name: 'Hidden Achievement', requirement: '' });
    }
  }
  if (filter === 'all') {
    const bucket = (card: AchievementCardModel) => card.kind === 'completed' ? 3
      : card.kind === 'hiddenPlaceholder' ? 2
        : card.kind === 'progress' && (card.progress || 0) > 0 ? 0 : 1;
    return cards.map((card, index) => ({ card, index, bucket: bucket(card) }))
      .sort((left, right) => left.bucket - right.bucket ||
        (left.bucket === 0 ? achievementCardProgressPercent(right.card) - achievementCardProgressPercent(left.card) : 0) ||
        left.index - right.index)
      .map(item => item.card);
  }
  if (filter === 'inProgress') {
    return cards.map((card, index) => ({ card, index }))
      .sort((left, right) => {
        const leftActive = left.card.kind === 'progress' && (left.card.progress || 0) > 0;
        const rightActive = right.card.kind === 'progress' && (right.card.progress || 0) > 0;
        if (leftActive !== rightActive) return leftActive ? -1 : 1;
        return leftActive ? achievementCardProgressPercent(right.card) - achievementCardProgressPercent(left.card) || left.index - right.index : left.index - right.index;
      }).map(item => item.card);
  }
  return cards;
}

export function earnedNonlegacyFamilyCount(state: AchievementAccountState) {
  return achievementCatalog.filter(definition => !definition.legacy && earnedTiers(state, definition.id).length > 0).length;
}

/** Gallery projection only: account ownership keeps every earned tier unchanged. */
export function highestEarnedGalleryCards(cards: AchievementCardModel[]): AchievementCardModel[] {
  const positions = new Map<string, number>();
  const highest = new Map<string, AchievementCardModel>();
  const result: (AchievementCardModel | null)[] = [];
  for (const card of cards) {
    const definition = card.achievementId ? achievementsById.get(card.achievementId) : undefined;
    if (!definition?.milestones || !card.achievementId) {
      result.push(card);
      continue;
    }
    if (!positions.has(card.achievementId)) {
      positions.set(card.achievementId, result.length);
      result.push(null);
    }
    highest.set(card.achievementId, card);
  }
  for (const [id, position] of positions) result[position] = highest.get(id)!;
  return result.filter((card): card is AchievementCardModel => card !== null);
}

/** Public snapshots contain only data allowed by the Achievement profile section. */
export function buildPublicAchievementSnapshot(state: AchievementAccountState): PublicAchievementSnapshot {
  const progress = Object.fromEntries(achievementCatalog
    .filter(definition => definition.visibility === 'visible' && definition.milestones)
    .flatMap(definition => {
      const count = Math.max(0, Math.floor(state.progress[definition.progressKey] || 0));
      return count ? [[definition.progressKey, count]] : [];
    }));
  const earned: Record<string, EarnedAchievement> = {};
  for (const definition of achievementCatalog) {
    const value = state.earned[definition.id];
    if (!value || !earnedTiers(state, definition.id).length) continue;
    earned[definition.id] = {
      earnedAt: Math.max(0, Math.floor(value.earnedAt || 0)),
      tiers: earnedTiers(state, definition.id).filter((tier): tier is number => tier !== undefined),
      legacy: definition.legacy,
      ...(Number.isFinite((value as EarnedAchievement & { verifiedAt?: number }).verifiedAt)
        ? { verifiedAt: (value as EarnedAchievement & { verifiedAt?: number }).verifiedAt } : {}),
    };
  }
  return { schemaVersion: 1, lifetimeXP: Math.max(0, Math.floor(state.lifetimeXP || 0)), progress, earned };
}

import { emptyAchievementState, type AchievementAccountState } from '../domain/achievement-engine.js';
import { achievementsById } from '../domain/achievement-catalog.js';
import { avatarRingGeometry, buildAchievementCards, earnedNonlegacyFamilyCount, type AchievementFilter, type PublicAchievementSnapshot } from '../domain/achievement-presentation.js';
import { playerLevelProgress } from '../domain/achievement-progression.js';
import { getCachedAchievementState, isAchievementStateCacheFresh, readAchievementState, subscribeAchievementState } from '../services/achievement-store.js';
import { session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { esc } from './dom.js';
import { achievementBadgeMarkup, openAchievementBadgeViewer } from './achievement-badge.js';

const filters: { id: AchievementFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'inProgress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
];

let ownFilter: AchievementFilter = 'all';
const publicFilters = new Map<string, AchievementFilter>();
let pendingState: Promise<AchievementAccountState | null> | null = null;
let refreshProfile: (() => void) | null = null;
let subscribed = false;

function validProgression(value: unknown): PublicAchievementSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const snapshot = value as Partial<PublicAchievementSnapshot>;
  if (snapshot.schemaVersion !== 1 || !Number.isFinite(snapshot.lifetimeXP) || !snapshot.progress || !snapshot.earned) return null;
  return snapshot as PublicAchievementSnapshot;
}

export function getAchievementProgression(value: unknown): PublicAchievementSnapshot | null {
  return validProgression(value);
}

export function levelIndicatorMarkup(lifetimeXP: number | undefined) {
  if (!Number.isFinite(lifetimeXP)) return '';
  const level = playerLevelProgress(Math.max(0, lifetimeXP!)).level;
  return `<span class="ppAchievementLevel" aria-label="Level ${level}">Level ${level}</span>`;
}

export function avatarProgressMarkup(avatar: string, lifetimeXP: number | undefined) {
  if (!Number.isFinite(lifetimeXP)) return avatar;
  const geometry = avatarRingGeometry(playerLevelProgress(Math.max(0, lifetimeXP!)).progressPercent);
  const fill = geometry.fillLength > 0
    ? `<circle class="ppAchievementRingFill" cx="40" cy="40" r="35" transform="rotate(${geometry.rotationDegrees} 40 40)" stroke-dasharray="${geometry.fillLength} ${geometry.remainingLength}"/>`
    : '';
  return `<span class="ppAchievementAvatar" aria-label="Level progress ${Math.round(geometry.percent)} percent">${avatar}<svg class="ppAchievementRing" viewBox="0 0 80 80" aria-hidden="true" focusable="false"><circle class="ppAchievementRingTrack" cx="40" cy="40" r="35" transform="rotate(${geometry.rotationDegrees} 40 40)" stroke-dasharray="${geometry.visibleArc} ${geometry.circumference - geometry.visibleArc}"/>${fill}</svg></span>`;
}

function progressBar(value: number, target: number, label: string) {
  const percent = target > 0 ? Math.min(100, Math.max(0, value / target * 100)) : 0;
  return `<div class="ppAchievementProgress" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${Math.min(value, target)}"><span style="width:${percent}%"></span></div>`;
}

function artwork(card: ReturnType<typeof buildAchievementCards>[number], interactive = false) {
  const definition = card.achievementId ? achievementsById.get(card.achievementId) : undefined;
  if (!definition) return '<span class="ppAchievementArtwork" data-badge-shape="roundedSquare" data-earned="false"><span aria-hidden="true">?</span></span>';
  const owned = card.kind === 'completed' || (card.kind === 'progress' && !!card.earnedTier);
  return achievementBadgeMarkup(definition, {
    earned: owned,
    tier: card.tier || card.earnedTier,
    interactive,
    label: card.tier ? `${card.name}, tier ${card.tier}` : card.name,
    requirement: card.requirement,
    rarity: card.rarity,
  });
}

function levelCard(state: AchievementAccountState) {
  const level = playerLevelProgress(state.lifetimeXP);
  const upcoming = level.level + 1;
  return `<section class="ppAchievementLevelCard" aria-label="Player progression"><div class="ppAchievementLevelIcon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 4 29.8 16l13.2 1.9-9.5 9.2 2.2 13L24 34l-11.7 6.1 2.2-13L5 17.9 18.2 16 24 4Z"/><circle cx="24" cy="23" r="5"/></svg></div><div class="ppAchievementLevelInfo"><div class="ppAchievementLevelTitle"><div><span class="ppAchievementEyebrow">PLAYER LEVEL</span><h3>Level ${level.level}</h3></div><strong>${level.lifetimeXP.toLocaleString()} XP</strong></div>${progressBar(level.xpTowardNextLevel, level.xpRequiredForNextLevel, `Level ${upcoming} progress`)}<div class="ppAchievementLevelMeta"><span>${level.xpTowardNextLevel.toLocaleString()} / ${level.xpRequiredForNextLevel.toLocaleString()} XP</span><span>Level ${upcoming} · ${level.remainingXP.toLocaleString()} XP remaining</span></div></div></section>`;
}

function rarityText(value: number | undefined) {
  if (value === undefined) return '';
  const percent = value < 0.05 ? '&lt;0.1' : value.toFixed(1);
  return `<small class="ppAchievementRarity">${percent}% of players earned this</small>`;
}

function cardMarkup(card: ReturnType<typeof buildAchievementCards>[number]) {
  if (card.kind === 'hiddenPlaceholder') {
    return `<article class="ppAchievementCard ppAchievementMystery">${artwork(card)}<div><h3>Hidden Achievement</h3><p>Keep exploring PlayPrint to discover an achievement.</p></div></article>`;
  }
  if (card.kind === 'mysterious') {
    return `<article class="ppAchievementCard ppAchievementMystery">${artwork(card)}<div><h3>${esc(card.name)}</h3><p>${esc(card.requirement)}</p></div></article>`;
  }
  if (card.kind === 'progress') {
    const progress = card.progress || 0, target = card.target || 1;
    return `<article class="ppAchievementCard ppAchievementInProgress">${artwork(card)}<div class="ppAchievementCardBody"><h3>${esc(card.name)}</h3><p>${esc(card.requirement)}</p><strong class="ppAchievementReward">+${(card.xp || 0).toLocaleString()} XP</strong>${progressBar(progress, target, `${card.name} progress`)}<div class="ppAchievementCardMeta"><span>${progress.toLocaleString()} / ${target.toLocaleString()}</span><span>${(card.remaining || 0).toLocaleString()} remaining</span></div></div></article>`;
  }
  const completedLabel = card.tier ? `Tier ${card.tier} earned` : 'Completed';
  return `<article class="ppAchievementCard ppAchievementCompleted">${artwork(card, true)}<div class="ppAchievementCardBody"><div class="ppAchievementCompletedHead"><h3>${esc(card.name)}</h3><span aria-label="${completedLabel}" class="ppAchievementCheck">✓</span></div><p>${esc(card.requirement)}</p>${card.tier ? `<small class="ppAchievementTier">${completedLabel}</small>` : ''}${rarityText(card.rarity)}</div></article>`;
}

export function achievementCollectionMarkup(
  state: AchievementAccountState,
  filter: AchievementFilter = 'all',
  options: { publicId?: string; rarity?: PublicAchievementSnapshot['rarity'] } = {},
) {
  const count = earnedNonlegacyFamilyCount(state);
  const filterButtons = filters.map(item => `<button type="button" data-achievement-filter="${item.id}" data-achievement-filter-owner="${options.publicId ? `public:${esc(options.publicId)}` : 'self'}" aria-pressed="${filter === item.id}">${item.label}</button>`).join('');
  const cards = buildAchievementCards(state, filter, options.rarity);
  const empty = filter === 'inProgress'
    ? 'No visible achievements are in progress right now.'
    : filter === 'completed' ? 'Achievements you earn will be collected here.' : 'Achievements will appear here as you play.';
  return `${levelCard(state)}<div class="ppAchievementSummary"><span>Achievement Collection</span><strong>${count} / 59 families</strong></div><div class="ppAchievementFilters" role="group" aria-label="Achievement filter">${filterButtons}</div><div class="ppAchievementList">${cards.map(cardMarkup).join('') || `<p class="ppAchievementEmpty">${empty}</p>`}</div>`;
}

export function achievementPageMarkup(state?: AchievementAccountState | null) {
  return achievementCollectionMarkup(state || getCachedAchievementState() || emptyAchievementState(), ownFilter);
}

export function sharedAchievementState(snapshot: PublicAchievementSnapshot | null | undefined): AchievementAccountState | null {
  if (!snapshot) return null;
  return {
    schemaVersion: 1,
    revision: 0,
    lifetimeXP: Math.max(0, Math.floor(snapshot.lifetimeXP)),
    progress: snapshot.progress,
    earned: snapshot.earned,
    collectionBonuses: {},
    migration: { version: 1, status: 'complete' },
  };
}

export function publicAchievementCollectionMarkup(uid: string, snapshot: PublicAchievementSnapshot | null) {
  if (!snapshot) return '<p class="muted">Achievements are not available yet.</p>';
  const filter = publicFilters.get(uid) || 'all';
  const state = sharedAchievementState(snapshot);
  // Profile owners can edit their shared section, so only a future trusted rarity source may supply this value.
  return state ? achievementCollectionMarkup(state, filter, { publicId: uid }) : '<p class="muted">Achievements are not available yet.</p>';
}

export function ensureOwnAchievementState() {
  if (!session.uid || isAchievementStateCacheFresh() || pendingState) return;
  pendingState = readAchievementState(0).finally(() => { pendingState = null; });
  void pendingState.then(() => refreshProfile?.()).catch(() => {});
}

export function attachAchievementActions(refresh: () => void) {
  refreshProfile = refresh;
  if (subscribed) return;
  subscribed = true;
  subscribeAchievementState(() => {
    const visible = navigation.page === 'profile' ||
      (navigation.page === 'section' && navigation.section === 'Achievements');
    if (visible) refreshProfile?.();
  });
  document.addEventListener('click', event => {
    const badgeButton = (event.target as HTMLElement).closest<HTMLButtonElement>('.ppAchievementBadgeButton');
    if (badgeButton) {
      const definition = achievementsById.get(badgeButton.dataset.achievementId || '');
      if (!definition) return;
      const tier = Number(badgeButton.dataset.achievementTier) || undefined;
      const requirement = badgeButton.dataset.achievementRequirement || definition.requirement;
      const rarity = Number(badgeButton.dataset.achievementRarity);
      openAchievementBadgeViewer(definition, tier, requirement, Number.isFinite(rarity) && rarity > 0 ? rarity : undefined);
      return;
    }
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-achievement-filter]');
    if (!button) return;
    const value = button.dataset.achievementFilter as AchievementFilter;
    const owner = button.dataset.achievementFilterOwner || 'self';
    if (!filters.some(filter => filter.id === value)) return;
    if (owner === 'self') ownFilter = value;
    else publicFilters.set(owner.slice('public:'.length), value);
    refreshProfile?.();
  });
}

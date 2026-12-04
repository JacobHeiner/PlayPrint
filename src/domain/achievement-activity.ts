import type { AchievementActivitySignal } from './achievement-engine.js';
import type { GameMetadata, JournalEntry, SavedReview, ActivityEvent, TierCollection, TierList } from './models.js';
import { normalizeFavorites, type Favorite } from './favorites.js';
import { tier } from './scoring.js';

export const achievementPreferenceKeys = new Set([
  'playprint.reviews.v1',
  'playprint.activity.v1',
  'playprint.journal.v1',
  'playprint.backlog.v1',
  'playprint.backlogDates',
  'playprint.collections.v6',
  'playprint.tierlists.v6',
  'playprint.favorites',
  'playprint.profile64',
  'playprint.igdbCatalog',
]);

export type AchievementPreferences = Record<string, string | null | undefined>;

function parse<T>(raw: string | null | undefined, fallback: T): T {
  try { return raw == null ? fallback : JSON.parse(raw) as T; } catch { return fallback; }
}

function idOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const row = value as { gameId?: unknown; id?: unknown };
  return typeof row.gameId === 'string' ? row.gameId : typeof row.id === 'string' ? row.id : '';
}

function values<T>(raw: string | null | undefined): T[] {
  const result = parse<unknown>(raw, []);
  return Array.isArray(result) ? result as T[] : [];
}

function textOfReview(review: SavedReview) {
  const text = review.note || review.richNote || '';
  return String(text).replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').trim();
}

function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function reviewConditionUnlocks(review: SavedReview) {
  const score = reviewScore(review);
  const words = wordCount(textOfReview(review));
  const unlock: string[] = [];
  if (score === 100) unlock.push('achievement-21');
  if (typeof score === 'number' && ['D', 'F'].includes(tier(score) || '')) unlock.push('achievement-22');
  if (score === 50) unlock.push('achievement-26');
  const categories = (review.details || []).flatMap(group => group.filter((value): value is number => typeof value === 'number' && Number.isFinite(value)));
  if (categories.some(value => value === 1) && categories.some(value => value === 5)) unlock.push('achievement-29');
  if (words >= 1000) unlock.push('achievement-52');
  if (words >= 1 && words <= 5) unlock.push('achievement-53');
  return unlock;
}

function metaById(prefs: AchievementPreferences) {
  const rows = values<{ id?: string; name?: string; meta?: GameMetadata }>(prefs['playprint.igdbCatalog']);
  return new Map(rows.filter(row => typeof row.id === 'string').map(row => [row.id!, row.meta || {}]));
}

function dateYear(value?: string) {
  const match = /^(\d{4})/.exec(value || '');
  return match ? Number(match[1]) : undefined;
}

function releaseDay(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : undefined;
}

function yearsApartAtLeast(values: number[], years: number) {
  const dates = values.map(value => new Date(value)).filter(date => Number.isFinite(date.getTime())).sort((a, b) => a.getTime() - b.getTime());
  if (dates.length < 2) return false;
  const cutoff = shiftCalendarDate(dates.at(-1)!.getTime(), 'years', -years);
  return dates[0].getTime() <= cutoff.getTime();
}

function shiftCalendarDate(start: number, unit: 'months' | 'years', amount: number) {
  const shifted = new Date(start);
  const day = shifted.getUTCDate();
  const monthIndex = shifted.getUTCFullYear() * 12 + shifted.getUTCMonth() + (unit === 'months' ? amount : amount * 12);
  const year = Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  shifted.setUTCFullYear(year, month, Math.min(day, lastDay));
  return shifted;
}

function elapsedCalendarTimeAtLeast(time: number, start: number, unit: 'months' | 'years', amount: number) {
  return Number.isFinite(time) && Number.isFinite(start) && time >= shiftCalendarDate(start, unit, amount).getTime();
}

function eventId(prefix: string, id: string) {
  return `${prefix}:${id}`;
}

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function reviewScore(review: SavedReview) {
  return typeof review.finalScore === 'number' ? review.finalScore :
    typeof review.calculatedScore === 'number' ? review.calculatedScore : review.overall;
}

function addSignal(
  signals: AchievementActivitySignal[],
  id: string,
  occurredAt: number,
  options: Partial<AchievementActivitySignal> = {},
) {
  signals.push({ id, occurredAt, ...options });
}

function latestUniqueReviews(reviews: SavedReview[]) {
  const map = new Map<string, SavedReview>();
  for (const review of reviews) {
    const id = review.gameId || review.id;
    if (typeof id === 'string' && id) map.set(id, review);
  }
  return [...map.values()];
}

function buildReviewSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined, prefs: AchievementPreferences) {
  const before = latestUniqueReviews(values<SavedReview>(beforeRaw));
  const after = latestUniqueReviews(values<SavedReview>(afterRaw));
  const old = new Map(before.map(review => [review.gameId || review.id, review]));
  const metas = metaById(prefs);
  const signals: AchievementActivitySignal[] = [];
  const seenGenres = new Set<string>();
  const seenPlatforms = new Set<string>();
  const seenDecades = new Set<number>();
  const markReviewMetadata = (review: SavedReview) => {
    const id = review.gameId || review.id;
    const meta = metas.get(id) || {};
    for (const value of meta.genres || []) if (value.trim()) seenGenres.add(value.trim().toLowerCase());
    for (const value of meta.platformDetails?.map(row => row.name) || meta.platforms || [])
      if (value.trim()) seenPlatforms.add(value.trim().toLowerCase());
    const year = dateYear(meta.released);
    if (year) seenDecades.add(Math.floor(year / 10));
  };
  for (const review of [...before].sort((left, right) => left.saved - right.saved)) markReviewMetadata(review);

  const additions = after.filter(review => !old.has(review.gameId || review.id))
    .sort((left, right) => left.saved - right.saved || String(left.gameId || left.id).localeCompare(String(right.gameId || right.id)));
  for (const review of additions) {
    const id = review.gameId || review.id;
    if (!id) continue;
    const meta = metas.get(id) || {};
    const year = dateYear(meta.released);
    const written = textOfReview(review);
    const progress: Record<string, number> = { 'achievement-1': 1 };
    const genres = [...new Set((meta.genres || []).filter(value => typeof value === 'string' && value.trim()))];
    const platforms = [...new Set((meta.platformDetails?.map(row => row.name) || meta.platforms || []).filter(value => typeof value === 'string' && value.trim()))];
    const newGenres = genres.filter(value => !seenGenres.has(value.trim().toLowerCase()));
    const newPlatforms = platforms.filter(value => !seenPlatforms.has(value.trim().toLowerCase()));
    if (newGenres.length) progress['achievement-9'] = newGenres.length;
    if (newPlatforms.length) progress['achievement-10'] = newPlatforms.length;
    const decade = year ? Math.floor(year / 10) : undefined;
    if (decade !== undefined && !seenDecades.has(decade)) progress['achievement-11'] = 1;
    if (written) progress['achievement-2'] = 1;
    const reviewTime = Number.isFinite(review.saved) ? review.saved : undefined;
    const release = releaseDay(meta.released);
    if (reviewTime !== undefined && release && elapsedCalendarTimeAtLeast(reviewTime, release.getTime(), 'years', 20))
      progress['achievement-13'] = 1;
    const unlock = reviewConditionUnlocks(review);
    if (year) {
      const years = after.flatMap(item => {
        const date = releaseDay(metas.get(item.gameId || item.id)?.released);
        return date ? [date.getTime()] : [];
      });
      if (yearsApartAtLeast(years, 30)) unlock.push('achievement-41');
    }
    const franchises = new Map<string, number>();
    const developers = new Map<string, number>();
    for (const item of after) {
      const itemMeta = metas.get(item.gameId || item.id);
      for (const franchise of new Set((itemMeta?.franchises || []).map(value => value.trim().toLowerCase()).filter(Boolean)))
        franchises.set(franchise, (franchises.get(franchise) || 0) + 1);
      for (const developer of new Set((itemMeta?.developers || []).filter((value): value is string => Boolean(value)).map(value => value.trim().toLowerCase()).filter(Boolean)))
        developers.set(developer, (developers.get(developer) || 0) + 1);
    }
    if ([...franchises.values()].some(count => count >= 5)) unlock.push('achievement-42');
    if ([...developers.values()].some(count => count >= 10)) unlock.push('achievement-43');
    const decadeCount = new Set(after.flatMap(item => {
      const y = dateYear(metas.get(item.gameId || item.id)?.released);
      return y ? [Math.floor(y / 10)] : [];
    })).size;
    const genreCount = new Set(after.flatMap(item => (metas.get(item.gameId || item.id)?.genres || []).map(value => value.trim().toLowerCase()))).size;
    if (decadeCount >= 5) unlock.push('achievement-39');
    if (genreCount >= 10) unlock.push('achievement-40');
    const scores = after.flatMap(item => {
      const value = typeof item.finalScore === 'number' ? item.finalScore :
        typeof item.calculatedScore === 'number' ? item.calculatedScore :
          typeof item.overall === 'number' ? item.overall : undefined;
      return value === undefined ? [] : [value];
    });
    if (scores.length >= 10 && scores.reduce((sum, value) => sum + value, 0) / scores.length < 60)
      unlock.push('achievement-27');
    addSignal(signals, eventId('review', id), review.saved || Date.now(), {
      progress,
      unlock: [...new Set(unlock)],
      baseRewards: 50,
      groupId: eventId('review-activity', id),
      details: { gameId: id },
    });
    markReviewMetadata(review);
  }
  for (const updated of after) {
    const id = updated.gameId || updated.id;
    const previous = old.get(id);
    if (!previous) continue;
    const previousScore = reviewScore(previous);
    const nextScore = reviewScore(updated);
    if (JSON.stringify(previous) === JSON.stringify(updated)) continue;
    const editGroup = eventId('review-edit', id) + ':' + stableHash(JSON.stringify(updated));
    if (typeof previousScore === 'number' && typeof nextScore === 'number' && Math.abs(previousScore - nextScore) >= 20)
      addSignal(signals, eventId('score-change', id), updated.saved || Date.now(), { unlock: ['achievement-25'], groupId: editGroup });
    for (const achievementId of reviewConditionUnlocks(updated))
      addSignal(signals, eventId(`review-condition:${achievementId}`, id), updated.saved || Date.now(), { unlock: [achievementId], groupId: editGroup });
    if (!textOfReview(previous) && textOfReview(updated))
      addSignal(signals, eventId('written-review', id), updated.saved || Date.now(), { progress: { 'achievement-2': 1 }, groupId: editGroup });
  }
  return signals;
}

function buildStatusSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined, prefs: AchievementPreferences) {
  const before = values<ActivityEvent>(beforeRaw);
  const after = values<ActivityEvent>(afterRaw);
  const existing = new Set(before.map(item => item.id || `${item.gameId}:${item.time}`));
  const backlogDates = parse<Record<string, number>>(prefs['playprint.backlogDates'], {});
  const signals: AchievementActivitySignal[] = [];
  for (const item of [...after].sort((left, right) => left.time - right.time)) {
    const activityId = item.id || `${item.gameId}:${item.time}`;
    if (!item.gameId || existing.has(activityId)) continue;
    const history = after.filter(candidate => candidate.gameId === item.gameId && candidate.time < item.time).sort((a, b) => b.time - a.time);
    if (item.status === 'Completed') {
      const uniqueCompletionId = eventId('completed-game', item.gameId);
      const previousCompleted = history.some(candidate => candidate.status === 'Completed');
      const stoppedBeforeReplay = history.find(candidate => ['Dropped', 'Stopped'].includes(candidate.status)) &&
        history.find(candidate => ['Playing', 'Completed'].includes(candidate.status));
      const firstCompletion = history.filter(candidate => candidate.status === 'Completed').sort((left, right) => left.time - right.time)[0];
      const firstCompletionTime = firstCompletion?.time || item.time;
      const addedBacklogTime = backlogDates[item.gameId];
      addSignal(signals, uniqueCompletionId, item.time, {
        progress: {
          'achievement-16': 1,
          ...(addedBacklogTime && addedBacklogTime <= firstCompletionTime ? { 'achievement-14': 1 } : {}),
        },
        baseRewards: 25,
        groupId: eventId('completion-activity', item.gameId),
        details: { gameId: item.gameId, action: item.action || '' },
      });
      const activitySignalId = activityId;
      if (previousCompleted)
        addSignal(signals, eventId('repeat-completion', activitySignalId), item.time, { unlock: ['achievement-50'], groupId: eventId('repeat-activity', activitySignalId) });
      if (stoppedBeforeReplay)
        addSignal(signals, eventId('second-chance', activitySignalId), item.time, { unlock: ['achievement-46'], groupId: eventId('completion-activity', item.gameId) });
      if (addedBacklogTime && elapsedCalendarTimeAtLeast(item.time, addedBacklogTime, 'years', 1))
        addSignal(signals, eventId('late-completion', activitySignalId), item.time, { unlock: ['achievement-49'], groupId: eventId('completion-activity', item.gameId) });
    }
    if (item.status === 'Playing' && item.action === 'Resumed playing') {
      const previousPaused = history.find(candidate => candidate.status === 'Paused');
      if (previousPaused && item.time - previousPaused.time >= 30 * 24 * 60 * 60 * 1000)
        addSignal(signals, eventId('resume-after-pause', item.gameId), item.time, { unlock: ['achievement-47'], groupId: eventId('status-activity', item.gameId) });
    }
    const stateChanges = after.filter(candidate => candidate.gameId === item.gameId && candidate.time <= item.time);
    if (stateChanges.length >= 5) addSignal(signals, eventId('status-changes', item.gameId), item.time, { unlock: ['achievement-56'], groupId: eventId('status-activity', item.gameId) });
  }
  return signals;
}

function buildJournalSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined) {
  const before = values<JournalEntry>(beforeRaw);
  const oldIds = new Set(before.map(item => item.id || `${item.gameId}:${item.time}`));
  return values<JournalEntry>(afterRaw).flatMap(item => {
    const id = item.id || `${item.gameId}:${item.time}`;
    const text = String(item.text || item.note || item.rich || item.richNote || '').replace(/<[^>]*>/g, ' ').trim();
    if (oldIds.has(id) || !text || !item.gameId) return [];
    return [{
      id: eventId('journal-entry', id),
      occurredAt: item.time || Date.now(),
      progress: { 'achievement-18': 1 },
      baseRewards: 10,
      groupId: eventId('journal-activity', id),
    }];
  });
}

function buildBacklogSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined, prefs: AchievementPreferences) {
  const old = new Set(values<unknown>(beforeRaw).map(idOf).filter(Boolean));
  const after = new Set(values<unknown>(afterRaw).map(idOf).filter(Boolean));
  const dates = parse<Record<string, number>>(prefs['playprint.backlogDates'], {});
  const signals: AchievementActivitySignal[] = [];
  for (const id of after) {
    if (old.has(id)) continue;
    signals.push({
      id: eventId('backlog-game', id),
      occurredAt: dates[id] || Date.now(),
      progress: { 'achievement-17': 1 },
      groupId: eventId('backlog-activity', id),
      details: { gameId: id },
    });
  }
  if (after.size >= 100 && (beforeRaw == null || old.size < 100))
    signals.push({ id: 'backlog-size:100', occurredAt: Date.now(), unlock: ['achievement-61'], groupId: 'backlog-size:100' });
  if ([...after].some(id => dates[id] && elapsedCalendarTimeAtLeast(Date.now(), dates[id], 'months', 6)))
    signals.push({ id: 'backlog-six-months:eligible', occurredAt: Date.now(), unlock: ['achievement-60'], groupId: 'backlog-six-months:eligible' });
  return signals;
}

function buildCollectionSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined) {
  const before = values<TierCollection>(beforeRaw);
  const after = values<TierCollection>(afterRaw);
  const oldGames = new Set(before.flatMap(collection => collection.games || []));
  const afterGames = new Set(after.flatMap(collection => collection.games || []));
  const signals: AchievementActivitySignal[] = [];
  for (const gameId of afterGames) {
    if (!oldGames.has(gameId)) signals.push({ id: eventId('gameshelf-game', gameId), occurredAt: Date.now(), progress: { 'achievement-15': 1 }, groupId: eventId('gameshelf-activity', gameId) });
  }
  const qualifyingBefore = new Set(before.filter(collection => new Set(collection.games || []).size >= 25).map(collection => collection.id));
  for (const collection of after) {
    if (new Set(collection.games || []).size < 25 || qualifyingBefore.has(collection.id)) continue;
    signals.push({
      id: eventId('custom-collection:size-25', collection.id),
      occurredAt: Date.now(),
      unlock: ['achievement-54'],
      groupId: eventId('custom-collection-activity', collection.id),
      details: { collectionId: collection.id },
    });
  }
  return signals;
}

function buildTierListSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined) {
  const before = new Set(values<TierList>(beforeRaw).filter(row => row && !row._legacyPrivate).map(row => row.id));
  return values<TierList>(afterRaw).flatMap(row => row && row.id && !row._legacyPrivate && !before.has(row.id)
    ? [{ id: eventId('custom-tier-list', row.id), occurredAt: Date.now(), progress: { 'achievement-19': 1 }, groupId: eventId('custom-tier-list-activity', row.id) }]
    : []);
}

function buildFavoriteSignals(afterRaw: string | null | undefined) {
  const favorites = normalizeFavorites(parse<Favorite[]>(afterRaw, []));
  return favorites.length >= 8 ? [{ id: 'favorites:all-eight', occurredAt: Date.now(), unlock: ['achievement-51'], groupId: 'favorites:all-eight' }] : [];
}

function buildProfileSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined) {
  const before = parse<{ image?: string; savedImage?: string; bio?: string }>(beforeRaw, {});
  const after = parse<{ image?: string; savedImage?: string; bio?: string }>(afterRaw, {});
  const customizedImage = Boolean(after.image || after.savedImage);
  const profileWasCustomized = Boolean(before.image || before.savedImage) && Boolean(before.bio?.trim());
  return customizedImage && Boolean(after.bio?.trim()) && !profileWasCustomized
    ? [{ id: 'profile:customized-avatar-and-bio', occurredAt: Date.now(), unlock: ['achievement-55'], groupId: 'profile:customized-avatar-and-bio' }]
    : [];
}

export function achievementSignalsForPreferenceChange(
  key: string,
  beforeRaw: string | null | undefined,
  afterRaw: string | null | undefined,
  preferences: AchievementPreferences,
) {
  switch (key) {
    case 'playprint.reviews.v1': return buildReviewSignals(beforeRaw, afterRaw, preferences);
    case 'playprint.activity.v1': return buildStatusSignals(beforeRaw, afterRaw, preferences);
    case 'playprint.journal.v1': return buildJournalSignals(beforeRaw, afterRaw);
    case 'playprint.backlog.v1': return buildBacklogSignals(beforeRaw, afterRaw, preferences);
    case 'playprint.collections.v6': return buildCollectionSignals(beforeRaw, afterRaw);
    case 'playprint.tierlists.v6': return buildTierListSignals(beforeRaw, afterRaw);
    case 'playprint.favorites': return buildFavoriteSignals(afterRaw);
    case 'playprint.profile64': return buildProfileSignals(beforeRaw, afterRaw);
    default: return [];
  }
}

import type { AchievementActivitySignal } from './achievement-engine.js';
import type { GameMetadata, JournalEntry, SavedReview, ActivityEvent, TierCollection, TierList } from './models.js';
import { normalizeFavorites, type Favorite } from './favorites.js';
import { tier } from './scoring.js';

export const achievementPreferenceKeys = new Set([
  'playprint.reviews.v1',
  'playprint.activity.v1',
  'playprint.achievementStatusHistory.v1',
  'playprint.journal.v1',
  'playprint.backlog.v1',
  'playprint.backlogDates',
  'playprint.backlogHistory.v1',
  'playprint.collections.v6',
  'playprint.tierlists.v6',
  'playprint.favorites',
  'playprint.profile64',
  'playprint.birthYear',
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

function releaseMetadata(meta: GameMetadata) {
  const value = typeof meta.released === 'string' ? meta.released.trim() : '';
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  const year = match ? Number(match[1]) : undefined;
  if (!year || year > 9999) return {} as { year?: number; day?: Date; timestamp?: number };
  if (match?.[2] && (Number(match[2]) < 1 || Number(match[2]) > 12)) return {};
  let day: Date | undefined;
  if (match?.[3]) {
    const parsed = new Date(value + 'T00:00:00Z');
    if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value) day = parsed;
  }
  const timestamp = meta.releaseDatePrecision === 'timestamp' && Number.isFinite(meta.releaseTimestamp)
    ? meta.releaseTimestamp : undefined;
  return { year, day, timestamp };
}

function dateYear(value?: string) {
  return releaseMetadata({ released: value }).year;
}

function yearAnniversary(start: number, years: number) {
  const anniversary = new Date(start);
  const month = anniversary.getUTCMonth();
  const day = anniversary.getUTCDate();
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + years);
  if (anniversary.getUTCMonth() !== month || anniversary.getUTCDate() !== day) {
    anniversary.setUTCMonth(month + 1, 0);
  }
  return anniversary.getTime();
}

function oldSchoolEligible(reviewTime: number, meta: GameMetadata) {
  const release = releaseMetadata(meta);
  if (release.timestamp !== undefined) return reviewTime >= yearAnniversary(release.timestamp, 20);
  if (!release.day) return false;
  // For a date only release, wait until the day after its twentieth anniversary
  // so an unknown release time cannot make the award early.
  return reviewTime >= yearAnniversary(release.day.getTime(), 20) + 24 * 60 * 60 * 1000;
}

function validCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function recentReleaseEligibility(review: SavedReview, meta: GameMetadata) {
  const release = releaseMetadata(meta);
  if (!release.day) return { early: false, fresh: false };
  const publishedDate = validCalendarDate(review.publishedLocalDate)
    ? review.publishedLocalDate
    : Number.isFinite(review.saved) && review.saved > 0
      ? new Date(review.saved).toISOString().slice(0, 10)
      : undefined;
  if (!publishedDate) return { early: false, fresh: false };
  const releaseDate = release.day.toISOString().slice(0, 10);
  const dayOffset = Math.round((Date.parse(publishedDate + 'T00:00:00Z') - release.day.getTime()) / 86400000);
  return { early: dayOffset === 0, fresh: dayOffset >= 0 && dayOffset <= 6 };
}

function metadataIds(details: { id?: number; name: string }[] | undefined, names: readonly (string | undefined)[], prefix: string) {
  const rows: { id?: number; name: string }[] = details?.length ? details : names.filter((name): name is string => Boolean(name?.trim()))
    .map(name => ({ name: name!.trim() }));
  return [...new Set(rows.flatMap(row => {
    const name = canonicalDimension(row.name);
    if (Number.isSafeInteger(row.id)) return [`${prefix}:igdb:${row.id}`];
    return name ? [`${prefix}:name:${name}`] : [];
  }))];
}

function metadataDimensions(meta: GameMetadata) {
  const genreRows: { id?: number; name: string }[] = meta.genreDetails?.length ? meta.genreDetails : (meta.genres || []).map(name => ({ name }));
  const platformRows: { id?: number; name: string }[] = meta.platformDetails?.length ? meta.platformDetails : (meta.platforms || []).map(name => ({ name }));
  // Retain the platform IDs established by the earlier evaluator. Names are
  // normalized for compatible older records that lack IDs.
  const genres = [...new Set(genreRows.map(row => canonicalDimension(row.name)).filter(Boolean))];
  const platforms = [...new Set(platformRows.map(row => Number.isSafeInteger(row.id)
    ? String(row.id) : canonicalDimension(row.name)).filter(Boolean))];
  const release = releaseMetadata(meta);
  const releaseDate = release.day?.toISOString().slice(0, 10);
  return {
    genres,
    platforms,
    decades: release.year ? [Math.floor(release.year / 10)] : [],
    releaseYears: release.year ? [release.year] : [],
    releaseDates: releaseDate ? [releaseDate] : [],
  };
}

function metadataAchievementSignals(review: SavedReview, meta: GameMetadata, birthYear?: number, retroactive = false): AchievementActivitySignal[] {
  const gameId = review.gameId || review.id;
  const reviewTime = Number.isFinite(review.saved) ? review.saved : undefined;
  if (!gameId || reviewTime === undefined) return [];
  const occurredAt = reviewTime;
  const groupId = retroactive ? 'retroactive:migration:v3' : `game-metadata:${encodeURIComponent(gameId)}`;
  const signals: AchievementActivitySignal[] = [];
  const add = (id: string, options: Partial<AchievementActivitySignal>) => signals.push({
    id, occurredAt, retroactive, groupId, details: { gameId, source: 'game-metadata' }, ...options,
  });
  const indie = meta.indieClassification === 'indie' ||
    (meta.genreDetails || []).some(row => canonicalDimension(row.name) === 'indie') ||
    (meta.genres || []).some(value => canonicalDimension(value) === 'indie');
  if (indie) add(`indie-game:${encodeURIComponent(gameId)}`, { progress: { 'achievement-12': 1 } });
  if (oldSchoolEligible(reviewTime, meta))
    add(`old-school-game:${encodeURIComponent(gameId)}`, { progress: { 'achievement-13': 1 } });
  const recent = recentReleaseEligibility(review, meta);
  if (recent.early) add(`early-release:${encodeURIComponent(gameId)}`, { unlock: ['achievement-20'] });
  if (recent.fresh) add(`fresh-release:${encodeURIComponent(gameId)}`, { unlock: ['achievement-38'] });
  const year = releaseMetadata(meta).year;
  if (year && Number.isInteger(birthYear) && year < birthYear!)
    add(`before-my-time:${encodeURIComponent(gameId)}`, { unlock: ['achievement-37'], details: { gameId, releasedYear: year, birthYear } });
  const groups: Array<{ type: 'franchise' | 'developer'; identity: string }> = [
    ...metadataIds(meta.franchiseDetails, [], 'franchise').map(identity => ({ type: 'franchise' as const, identity })),
    ...metadataIds(meta.developerDetails, meta.developers || [], 'developer').map(identity => ({ type: 'developer' as const, identity })),
  ];
  for (const { type, identity } of groups) add(`metadata-group:${type}:${encodeURIComponent(identity)}:${encodeURIComponent(gameId)}`, {
    metadataGroup: { type, identity, gameId },
  });
  return signals;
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

export function localCalendarStamp(time: number, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(time);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    if (!values.year || !values.month || !values.day) return undefined;
    return { date: `${values.year}-${values.month}-${values.day}`, timeZone };
  } catch { return undefined; }
}

export function invalidReviewAttemptSignal(draftId: string | null | undefined, gameId: string | undefined, name: string, occurredAt = Date.now()): AchievementActivitySignal {
  const identity = draftId || gameId || canonicalDimension(name) || 'draft';
  return {
    id: `invalid-review-attempt:${identity}`,
    occurredAt,
    unlock: ['achievement-57'],
    groupId: `invalid-review-attempt:${identity}`,
  };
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

function canonicalDimension(value: unknown) {
  return typeof value === 'string' ? value.trim().normalize('NFKC').toLocaleLowerCase('en-US').replace(/\s+/g, ' ') : '';
}

function reviewScore(review: SavedReview) {
  return typeof review.finalScore === 'number' ? review.finalScore :
    typeof review.calculatedScore === 'number' ? review.calculatedScore : review.overall;
}

function reviewScores(reviews: SavedReview[]) {
  return latestUniqueReviews(reviews).flatMap(review => {
    const value = reviewScore(review);
    return typeof value === 'number' && Number.isFinite(value) ? [value] : [];
  });
}

function normalizedStatus(value: string) {
  return ({ 'Currently Playing': 'Playing', 'Recently Completed': 'Completed', Stopped: 'Dropped' } as Record<string, string>)[value] || value;
}

function actualStatusTimeline(events: ActivityEvent[], gameId: string) {
  const unique = new Map<string, ActivityEvent>();
  for (const event of events) {
    if (event.gameId !== gameId || !Number.isFinite(event.time)) continue;
    const id = event.id || `${event.gameId}:${event.time}`;
    if (!unique.has(id)) unique.set(id, event);
  }
  return [...unique.values()].sort((left, right) => left.time - right.time || String(left.id).localeCompare(String(right.id)))
    .filter((event, index, timeline) => index === 0 || normalizedStatus(event.status) !== normalizedStatus(timeline[index - 1].status));
}

function lightningFastSessions(events: ActivityEvent[], reviews: SavedReview[]) {
  const reviewTimes = new Map(latestUniqueReviews(reviews).map(review => [review.gameId || review.id, review.saved]));
  const signals: AchievementActivitySignal[] = [];
  const byGame = new Map<string, ActivityEvent[]>();
  events.forEach(event => { if (event.gameId) byGame.set(event.gameId, [...(byGame.get(event.gameId) || []), event]); });
  for (const [gameId, rows] of byGame) {
    const timeline = actualStatusTimeline(rows, gameId);
    const completions = timeline.filter(item => normalizedStatus(item.status) === 'Completed');
    const playing = timeline.filter(item => normalizedStatus(item.status) === 'Playing');
    const reviewTime = reviewTimes.get(gameId);
    if (!Number.isFinite(reviewTime)) continue;
    for (const start of playing) {
      const completed = completions.find(item => item.time > start.time && item.time - start.time <= 24 * 60 * 60 * 1000);
      if (!completed || reviewTime! <= start.time || reviewTime! - start.time > 24 * 60 * 60 * 1000) continue;
      signals.push({
        id: eventId('lightning-fast', String(start.id || `${gameId}:${start.time}`)),
        occurredAt: Math.max(completed.time, reviewTime!),
        unlock: ['achievement-28'],
        groupId: `lightning-fast:${gameId}`,
        details: { gameId, playingAt: start.time, completedAt: completed.time, reviewedAt: reviewTime },
      });
    }
  }
  return signals;
}

function statusMilestoneSignals(events: ActivityEvent[], now = Date.now()) {
  const ids = new Set<string>();
  for (const event of events) if (event.gameId) ids.add(event.gameId);
  const signals: AchievementActivitySignal[] = [];
  for (const gameId of ids) {
    const timeline = actualStatusTimeline(events, gameId);
    const changes = timeline.slice(1);
    if (changes.length >= 5) {
      const at = changes[4];
      signals.push({ id: `status-changes:${gameId}`, occurredAt: at.time, unlock: ['achievement-56'], groupId: `status-activity:${gameId}` });
    }
    for (let index = 0; index < timeline.length; index += 1) {
      const current = timeline[index];
      if (normalizedStatus(current.status) !== 'Playing' || index === 0) continue;
      const previous = timeline[index - 1];
      if (normalizedStatus(previous.status) === 'Paused' && current.time - previous.time >= 30 * 24 * 60 * 60 * 1000) {
        signals.push({ id: `resume-after-pause:${current.id || `${gameId}:${current.time}`}`, occurredAt: current.time, unlock: ['achievement-47'], groupId: `status-activity:${gameId}` });
      }
    }
    for (let index = 0; index < timeline.length; index += 1) {
      const completion = timeline[index];
      if (normalizedStatus(completion.status) !== 'Completed') continue;
      const prior = timeline.slice(0, index);
      const lastStopped = prior.map((item, priorIndex) => ({ item, priorIndex }))
        .filter(({ item }) => normalizedStatus(item.status) === 'Dropped').at(-1);
      if (lastStopped && prior.slice(lastStopped.priorIndex + 1).some(item => normalizedStatus(item.status) === 'Playing')) {
        signals.push({ id: `second-chance:${completion.id || `${gameId}:${completion.time}`}`, occurredAt: completion.time, unlock: ['achievement-46'], groupId: `completion-activity:${gameId}` });
      }
    }
    const completions = timeline.filter(item => normalizedStatus(item.status) === 'Completed');
    for (let index = 1; index < completions.length; index += 1) {
      const previous = completions[index - 1], current = completions[index];
      if (timeline.slice(timeline.indexOf(previous) + 1, timeline.indexOf(current)).some(item => normalizedStatus(item.status) === 'Playing')) {
        signals.push({ id: `repeat-completion:${current.id || `${gameId}:${current.time}`}`, occurredAt: current.time, unlock: ['achievement-50'], groupId: `repeat-activity:${gameId}` });
      }
    }
  }
  return signals.filter(signal => signal.occurredAt <= now);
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
  // Playtime totals, sharing intent and platform are never scoring or XP evidence.
  const reviewEvidence = ({ platform: _platform, reportedHours: _hours, reportedHoursAt: _hoursAt,
    postedReviewHoursTenths: _postedHours, postedReviewHoursAt: _postedAt, ...review }: SavedReview) => JSON.stringify(review);
  const old = new Map(before.map(review => [review.gameId || review.id, review]));
  if (before.length === after.length && after.every(review => {
    const previous = old.get(review.gameId || review.id);
    return previous && reviewEvidence(previous) === reviewEvidence(review);
  })) return [];
  const metas = metaById(prefs);
  const birthYearRaw = Number(prefs['playprint.birthYear']);
  const birthYear = Number.isInteger(birthYearRaw) && birthYearRaw >= 1900 && birthYearRaw <= new Date().getFullYear() ? birthYearRaw : undefined;
  const signals: AchievementActivitySignal[] = [];
  const additions = after.filter(review => !old.has(review.gameId || review.id))
    .sort((left, right) => left.saved - right.saved || String(left.gameId || left.id).localeCompare(String(right.gameId || right.id)));
  for (const review of additions) {
    const id = review.gameId || review.id;
    if (!id) continue;
    const meta = metas.get(id) || {};
    const written = textOfReview(review);
    const progress: Record<string, number> = { 'achievement-1': 1 };
    const dimensions = metadataDimensions(meta);
    if (written) progress['achievement-2'] = 1;
    const unlock = reviewConditionUnlocks(review);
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
      uniqueDimensions: dimensions,
      baseRewards: 50,
      groupId: eventId('review-activity', id),
      details: { gameId: id, publishedLocalDate: review.publishedLocalDate, publishedTimeZone: review.publishedTimeZone },
    });
    signals.push(...metadataAchievementSignals(review, meta, birthYear));
  }
  for (const updated of after) {
    const id = updated.gameId || updated.id;
    const previous = old.get(id);
    if (!previous) continue;
    const previousScore = reviewScore(previous);
    const nextScore = reviewScore(updated);
    if (reviewEvidence(previous) === reviewEvidence(updated)) continue;
    const editGroup = eventId('review-edit', id) + ':' + stableHash(reviewEvidence(updated));
    if (typeof previousScore === 'number' && typeof nextScore === 'number' && Math.abs(previousScore - nextScore) >= 20)
      addSignal(signals, eventId('score-change', id), updated.saved || Date.now(), { unlock: ['achievement-25'], groupId: editGroup });
    for (const achievementId of reviewConditionUnlocks(updated))
      addSignal(signals, eventId(`review-condition:${achievementId}`, id), updated.saved || Date.now(), { unlock: [achievementId], groupId: editGroup });
    if (!textOfReview(previous) && textOfReview(updated))
      addSignal(signals, eventId('written-review', id), updated.saved || Date.now(), { progress: { 'achievement-2': 1 }, groupId: editGroup });
  }
  const scores = reviewScores(after);
  if (scores.length >= 10 && scores.reduce((sum, value) => sum + value, 0) / scores.length < 60) {
    const latest = Math.max(...after.map(review => Number(review.saved) || 0));
    signals.push({ id: 'tough-but-fair:eligible', occurredAt: latest || Date.now(), unlock: ['achievement-27'], groupId: 'tough-but-fair' });
  }
  const dailyReviews = new Map<string, Set<string>>();
  const changedPublicationDays = new Set(additions.map(review => review.publishedLocalDate).filter((day): day is string => typeof day === 'string'));
  for (const review of after) {
    const gameId = review.gameId || review.id;
    if (!review.publishedLocalDate || !/^\d{4}-\d{2}-\d{2}$/.test(review.publishedLocalDate) || !gameId) continue;
    const games = dailyReviews.get(review.publishedLocalDate) || new Set<string>();
    games.add(gameId);
    dailyReviews.set(review.publishedLocalDate, games);
  }
  for (const [day, games] of dailyReviews) {
    if (changedPublicationDays.has(day) && games.size >= 5) signals.push({ id: `reviews-five-day:${day}`, occurredAt: Math.max(...after.filter(review => review.publishedLocalDate === day).map(review => review.saved)), unlock: ['achievement-33'], groupId: `daily-reviews:${day}` });
  }
  signals.push(...lightningFastSessions([
    ...values<ActivityEvent>(prefs['playprint.activity.v1']),
    ...values<ActivityEvent>(prefs['playprint.achievementStatusHistory.v1']),
  ], after));
  return signals;
}

function buildReviewMetadataSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined, prefs: AchievementPreferences) {
  const reviews = latestUniqueReviews(values<SavedReview>(prefs['playprint.reviews.v1']));
  const before = metaById({ 'playprint.igdbCatalog': beforeRaw });
  const after = metaById({ 'playprint.igdbCatalog': afterRaw });
  const changedIds = new Set([...new Set([...before.keys(), ...after.keys()])]
    .filter(id => JSON.stringify(before.get(id) || {}) !== JSON.stringify(after.get(id) || {})));
  const metas = after;
  const birthYear = Number(prefs['playprint.birthYear']);
  const validBirthYear = Number.isInteger(birthYear) && birthYear >= 1900 && birthYear <= new Date().getFullYear();
  return reviews.filter(review => changedIds.has(review.gameId || review.id)).flatMap(review => {
    const gameId = review.gameId || review.id;
    if (!gameId) return [];
    const meta = metas.get(gameId) || {};
    const uniqueDimensions = metadataDimensions(meta);
    const hasDimensions = Object.values(uniqueDimensions).some(values => values.length);
    const dimensionsSignal: AchievementActivitySignal[] = hasDimensions ? [{
      id: `review-metadata:${encodeURIComponent(gameId)}:${stableHash(JSON.stringify(uniqueDimensions))}`,
      occurredAt: Number.isFinite(review.saved) ? review.saved : Date.now(),
      retroactive: true,
      groupId: 'retroactive:migration:v3',
      uniqueDimensions,
      details: { gameId, source: 'metadata-refresh' },
    }] : [];
    return [...dimensionsSignal, ...metadataAchievementSignals(review, meta, validBirthYear ? birthYear : undefined, true)];
  });
}

function buildBirthYearSignals(prefs: AchievementPreferences) {
  const birthYear = Number(prefs['playprint.birthYear']);
  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > new Date().getFullYear()) return [];
  const metas = metaById(prefs);
  return latestUniqueReviews(values<SavedReview>(prefs['playprint.reviews.v1'])).flatMap(review => {
    const id = review.gameId || review.id;
    const releasedYear = dateYear(metas.get(id)?.released);
    return id && releasedYear !== undefined && releasedYear < birthYear
      ? [{ id: eventId('before-my-time', id), occurredAt: review.saved, unlock: ['achievement-37'], groupId: `before-my-time:${id}`, details: { gameId: id, birthYear, releasedYear } }]
      : [];
  });
}

function buildStatusSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined, prefs: AchievementPreferences) {
  const permanent = values<ActivityEvent>(prefs['playprint.achievementStatusHistory.v1']);
  const merge = (raw: string | null | undefined) => {
    const byId = new Map<string, ActivityEvent>();
    for (const event of [...values<ActivityEvent>(raw), ...permanent]) {
      const id = event.id || `${event.gameId}:${event.time}`;
      if (id) byId.set(id, event);
    }
    return [...byId.values()];
  };
  const before = merge(beforeRaw);
  const after = merge(afterRaw);
  const existing = new Set(values<ActivityEvent>(beforeRaw).map(item => item.id || `${item.gameId}:${item.time}`));
  const beforeById = new Map(before.map(item => [item.id || `${item.gameId}:${item.time}`, item]));
  const backlogDates = parse<Record<string, number>>(prefs['playprint.backlogDates'], {});
  const backlog = new Set(values<unknown>(prefs['playprint.backlog.v1']).map(idOf).filter(Boolean));
  const backlogPeriods = values<{ gameId?: string; addedAt?: number; removedAt?: number }>(prefs['playprint.backlogHistory.v1']);
  const signals: AchievementActivitySignal[] = [];
  const newEvents = [...after].filter(item => Number.isFinite(item.time)).sort((left, right) => left.time - right.time);
  for (const item of newEvents) {
    const activityId = item.id || `${item.gameId}:${item.time}`;
    if (!item.gameId || existing.has(activityId)) continue;
    const history = after.filter(candidate => candidate.gameId === item.gameId && candidate.time < item.time).sort((a, b) => b.time - a.time);
    const normalized = normalizedStatus(item.status);
    if (history[0] && normalizedStatus(history[0].status) === normalized) continue;
    if (normalized === 'Completed') {
      const uniqueCompletionId = eventId('completed-game', item.gameId);
      const addedBacklogTime = backlogDates[item.gameId];
      addSignal(signals, uniqueCompletionId, item.time, {
        progress: { 'achievement-16': 1 },
        baseRewards: 25,
        groupId: eventId('completion-activity', item.gameId),
        details: { gameId: item.gameId, action: item.action || '' },
      });
      // Only an active backlog period at completion qualifies. A later re-add starts a new period.
      const period = [...backlogPeriods].reverse().find(row => row.gameId === item.gameId && Number.isFinite(row.addedAt) && row.addedAt! <= item.time && (!Number.isFinite(row.removedAt) || row.removedAt! >= item.time));
      const continuousStart = period?.addedAt || (backlog.has(item.gameId) ? addedBacklogTime : undefined);
      if (continuousStart && continuousStart <= item.time && (period || backlog.has(item.gameId))) {
        addSignal(signals, eventId('backlog-slayer-game', item.gameId), item.time, {
          progress: { 'achievement-14': 1 }, groupId: eventId('backlog-slayer', item.gameId), details: { gameId: item.gameId },
        });
        if (elapsedCalendarTimeAtLeast(item.time, continuousStart, 'years', 1))
          addSignal(signals, eventId('late-completion', item.gameId), item.time, { unlock: ['achievement-49'], groupId: eventId('completion-activity', item.gameId) });
      }
    }
  }
  const achievementTimeline = after.map(item => beforeById.get(item.id || `${item.gameId}:${item.time}`) || item);
  const changedGames = new Set(newEvents.filter(item => item.gameId && !existing.has(item.id || `${item.gameId}:${item.time}`)).map(item => item.gameId));
  const relevantTimeline = achievementTimeline.filter(item => changedGames.has(item.gameId));
  signals.push(...statusMilestoneSignals(relevantTimeline));
  signals.push(...lightningFastSessions(relevantTimeline, values<SavedReview>(prefs['playprint.reviews.v1'])));
  return signals;
}

function buildJournalSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined) {
  const before = values<JournalEntry>(beforeRaw);
  const oldIds = new Set(before.map(item => item.id || `${item.gameId}:${item.time}`));
  return values<JournalEntry>(afterRaw).flatMap(item => {
    const id = item.id || `${item.gameId}:${item.time}`;
    const text = String(item.text || item.note || item.rich || item.richNote || '').replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;|&#160;|&#x0*a0;/gi, ' ').replace(/&(?:zwnj|zwj|#8204|#8205);/gi, '').trim();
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

function backlogPeriodSignals(beforeRaw: string | null | undefined, afterRaw: string | null | undefined) {
  const previousIds = new Set(values<{ id?: string }>(beforeRaw).map(period => period.id).filter((id): id is string => Boolean(id)));
  const periods = values<{ id?: string; gameId?: string; addedAt?: number; localDate?: string }>(afterRaw);
  const changedDays = new Set(periods.filter(period => period.id && !previousIds.has(period.id)).map(period => period.localDate).filter((day): day is string => typeof day === 'string'));
  const days = new Map<string, Set<string>>();
  for (const period of periods) {
    if (!period.gameId || !period.localDate || !/^\d{4}-\d{2}-\d{2}$/.test(period.localDate)) continue;
    const games = days.get(period.localDate) || new Set<string>();
    games.add(period.gameId);
    days.set(period.localDate, games);
  }
  const signals: AchievementActivitySignal[] = [];
  // Backlog additions already have a stable per-game signal. This record only
  // supplies a trustworthy local-day aggregate and preserves interval history.
  for (const [date, games] of days) {
    if (changedDays.has(date) && games.size >= 10) signals.push({ id: `backlog-ten-day:${date}`, occurredAt: Math.max(...periods.filter(period => period.localDate === date).map(period => period.addedAt || 0)), unlock: ['achievement-59'], groupId: `daily-backlog:${date}` });
  }
  return signals;
}

export function achievementTimedEligibilitySignals(prefs: AchievementPreferences, now = Date.now()) {
  const current = new Set(values<unknown>(prefs['playprint.backlog.v1']).map(idOf).filter(Boolean));
  const dates = parse<Record<string, number>>(prefs['playprint.backlogDates'], {});
  const periods = values<{ gameId?: string; addedAt?: number; removedAt?: number }>(prefs['playprint.backlogHistory.v1']);
  return [...current].some(id => {
    const currentPeriod = [...periods].reverse().find(period => period.gameId === id && !Number.isFinite(period.removedAt));
    const addedAt = currentPeriod?.addedAt || dates[id];
    return addedAt && elapsedCalendarTimeAtLeast(now, addedAt, 'months', 6);
  })
    ? [{ id: 'backlog-six-months:eligible', occurredAt: now, unlock: ['achievement-60'], groupId: 'backlog-six-months:eligible' }]
    : [];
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
  const after = parse<{ image?: string; savedImage?: string; icon?: number; iconColor?: string; color?: string; bio?: string }>(afterRaw, {});
  const customAvatar = (profile: typeof after) => Boolean(profile.image || profile.savedImage ||
    (Number.isInteger(profile.icon) && profile.icon !== 0) ||
    (profile.iconColor && profile.iconColor.toLowerCase() !== '#ffffff') ||
    (profile.color && profile.color.toLowerCase() !== '#8265bd'));
  return customAvatar(after) && Boolean(after.bio?.trim())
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
    case 'playprint.achievementStatusHistory.v1': {
      const activity = values<ActivityEvent>(preferences['playprint.activity.v1']);
      return buildStatusSignals(
        JSON.stringify([...values<ActivityEvent>(beforeRaw), ...activity]),
        JSON.stringify([...values<ActivityEvent>(afterRaw), ...activity]),
        preferences,
      );
    }
    case 'playprint.journal.v1': return buildJournalSignals(beforeRaw, afterRaw);
    case 'playprint.backlog.v1': return buildBacklogSignals(beforeRaw, afterRaw, preferences);
    case 'playprint.backlogHistory.v1': return backlogPeriodSignals(beforeRaw, afterRaw);
    case 'playprint.collections.v6': return buildCollectionSignals(beforeRaw, afterRaw);
    case 'playprint.tierlists.v6': return buildTierListSignals(beforeRaw, afterRaw);
    case 'playprint.favorites': return buildFavoriteSignals(afterRaw);
    case 'playprint.profile64': return buildProfileSignals(beforeRaw, afterRaw);
    case 'playprint.birthYear': return buildBirthYearSignals(preferences);
    case 'playprint.igdbCatalog': return buildReviewMetadataSignals(beforeRaw, afterRaw, preferences);
    default: return [];
  }
}

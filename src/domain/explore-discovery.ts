import { friendGameStatus } from './friend-game-activity.js';
import { igdbId, validTitle } from './game-metadata.js';
import { eligibleRelease, isPromotionalBrowserGame, normalizeSearch } from './search.js';
import { isDeletionAwareStatusPost } from '../services/activity-sync.js';
import type { ActivityPost, Game, GameMetadata } from './models.js';

export const discoveryWindow = 30 * 24 * 60 * 60 * 1000;
export const discoveryRailLimit = 12;
type ActivityKind = 'review' | 'completed' | 'playing';
export type DiscoveryActivity = Pick<ActivityPost, 'postId' | 'type' | 'authorId' | 'gameId' | 'name' | 'time'> & {
  kind: ActivityKind;
  recentReactions?: number;
};
export type RankedDiscoveryGame = { id: string; name: string; participants: number; weight: number; latest: number };
export type DiscoveryRecommendation = { game: Game; reason?: string };
type ReviewTaste = { id: string; score: number | null };

/** Convert only visibility-verified, shared posts. Exact IDs never use title keys. */
export function discoveryActivity(post: ActivityPost, now: number): DiscoveryActivity | undefined {
  if (post.local || !post.postId || !post.authorId || !post.gameId || !Number.isFinite(post.time) ||
      post.time < now - discoveryWindow || post.time > now || !validTitle(post.name, post.gameId)) return;
  // The caller verifies the underlying audience. The Home-only sharing
  // toggle is intentionally not an access rule for aggregate discovery.
  const status = isDeletionAwareStatusPost(post) ? friendGameStatus(post) : null;
  const kind = post.type === 'review' ? 'review' : status === 'Playing' ? 'playing' : status === 'Completed' ? 'completed' : null;
  if (!kind) return;
  const { postId, type, authorId, gameId, name, time } = post;
  return { postId, type, authorId, gameId, name, time, kind };
}

export function rankDiscoveryActivity(rows: readonly DiscoveryActivity[], scope: 'community' | 'friends', now: number) {
  const games = new Map<string, Map<string, Map<ActivityKind, DiscoveryActivity>>>();
  for (const post of rows) {
    if (!post.authorId || !post.gameId || !post.name || !Number.isFinite(post.time) ||
        post.time < now - discoveryWindow || post.time > now) continue;
    const authors = games.get(post.gameId) ?? new Map();
    const kinds = authors.get(post.authorId) ?? new Map();
    if ((kinds.get(post.kind)?.time ?? -Infinity) < post.time) kinds.set(post.kind, post);
    authors.set(post.authorId, kinds);
    games.set(post.gameId, authors);
  }
  const results: RankedDiscoveryGame[] = [];
  for (const [id, authors] of games) {
    let weight = 0, latest = -Infinity, name = '', reactions = 0, strongReactionSample = 0;
    for (const kinds of authors.values()) {
      const review = kinds.get('review');
      const completed = kinds.get('completed');
      const playing = kinds.get('playing');
      weight += (review ? 4 : 0) + (completed ? 3 : playing ? 2 : 0);
      if (review && Number.isFinite(review.recentReactions)) {
        const count = Math.max(0, Math.min(6, review.recentReactions!));
        reactions += count;
        strongReactionSample = Math.max(strongReactionSample, count);
      }
      for (const row of kinds.values()) {
        if (row.time > latest || (row.time === latest && row.name! < name)) {
          latest = row.time;
          name = row.name!;
        }
      }
    }
    // No inventing popularity from one prolific author. A single post can
    // qualify only when it drew multiple different reactions in this window.
    if (scope === 'community' && authors.size < 2 && strongReactionSample < 2) continue;
    results.push({ id, name, participants: authors.size, weight: weight + 0.65 * Math.min(10, reactions), latest });
  }
  return results.sort((a, b) => b.weight - a.weight || b.participants - a.participants ||
    b.latest - a.latest || a.id.localeCompare(b.id)).slice(0, discoveryRailLimit);
}

const relevant: [keyof GameMetadata, number][] = [
  ['genres', 1], ['themes', .7], ['gameModes', .35], ['perspectives', .2], ['franchises', .35],
];
function features(game: Game) {
  const tags = new Map<string, number>();
  for (const [kind, weight] of relevant) {
    const raw = game.meta?.[kind];
    if (!Array.isArray(raw)) continue;
    for (const item of raw) {
      if (typeof item !== 'string') continue;
      const tag = normalizeSearch(item);
      if (tag) tags.set(kind + ':' + tag, weight);
    }
  }
  return tags;
}
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export function exactDiscoveryRecommendations(
  pool: readonly Game[], favorites: ReadonlySet<string>, reviews: readonly ReviewTaste[],
  completed: ReadonlySet<string>, popular: readonly RankedDiscoveryGame[],
): { items: DiscoveryRecommendation[]; personalized: boolean } {
  const exact = new Map(pool.filter(game => game.id && validTitle(game.name, game.id)).map(game => [game.id, game]));
  const candidates = [...exact.values()].filter(game => !game.exactOnly && !game.meta?.excludedFromSearch &&
    eligibleRelease(game.meta?.label, game.name) && !isPromotionalBrowserGame(game.name, game.meta));
  const byReview = new Map<string, number[]>();
  for (const review of reviews) {
    if (review.score === null || !Number.isFinite(review.score)) continue;
    const values = byReview.get(review.id) ?? [];
    values.push(review.score);
    byReview.set(review.id, values);
  }
  const averageOf = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const history = [...byReview.values()].map(averageOf);
  const baseline = history.length > 1 ? averageOf(history) : 75;
  const blocked = new Set([...completed, ...favorites, ...reviews.map(review => review.id)]);
  const preferences = [...new Set([...byReview.keys(), ...favorites])].flatMap(id => {
    const game = exact.get(id);
    if (!game) return [];
    const tags = features(game);
    if (!tags.size) return [];
    const scores = byReview.get(id);
    const score = scores ? averageOf(scores) : undefined;
    const liking = favorites.has(id) ? 1.45 : score === undefined ? 0 :
      clamp((score - 75) / 25 * .7 + (score - baseline) / 32 * .3, -1, 1);
    return liking ? [{ name: game.name, tags, liking }] : [];
  });
  const trends = new Map(popular.map((item, ix) => [item.id, popular.length - ix]));
  const matched = candidates.filter(game => !blocked.has(game.id)).map(game => {
    const tags = features(game);
    const matches = preferences.map(pref => {
      let overlap = 0, total = 0, informative = false;
      for (const [tag, weight] of pref.tags) {
        total += weight;
        if (!tags.has(tag)) continue;
        overlap += weight;
        informative ||= tag.startsWith('genres:') || tag.startsWith('themes:');
      }
      return { name: pref.name, informative, value: overlap / Math.max(1.4, total) * pref.liking };
    }).sort((a, b) => b.value - a.value);
    const leading = matches.find(match => match.informative && match.value >= .25);
    const positive = matches.slice(0, 3).reduce((sum, match, i) => sum + .5 ** i * Math.max(0, match.value), 0);
    const negative = matches.slice(-3).reduce((sum, match) => sum + Math.min(0, match.value), 0);
    return { game, leading, affinity: positive + negative * .28, trend: trends.get(game.id) || 0,
      catalogInterest: typeof game.meta?.igdbRatingCount === 'number' && Number.isFinite(game.meta.igdbRatingCount)
        ? Math.max(0, game.meta.igdbRatingCount) : 0 };
  });
  const personalized = matched.filter(item => item.leading && item.affinity > .2).sort((a, b) =>
    b.affinity - a.affinity || b.trend - a.trend || b.catalogInterest - a.catalogInterest || a.game.id.localeCompare(b.game.id));
  if (personalized.length >= 2) return { personalized: true, items: personalized.slice(0, discoveryRailLimit)
    .map(({ game, leading }) => ({ game, reason: 'Similar genres or themes to ' + leading!.name })) };
  const general = matched.filter(item => item.trend || item.catalogInterest || item.game.cover || item.game.meta?.image ||
    igdbId(item.game.id) !== undefined);
  return { personalized: false, items: general.sort((a, b) => b.trend - a.trend || b.catalogInterest - a.catalogInterest ||
    a.game.name.localeCompare(b.game.name) || a.game.id.localeCompare(b.game.id)).slice(0, discoveryRailLimit)
    .map(({ game }) => ({ game })) };
}

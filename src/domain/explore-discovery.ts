import { friendGameStatus } from './friend-game-activity.js';
import { coverUrl, validTitle } from './game-metadata.js';
import { distinctEdition, eligibleRelease, isPromotionalBrowserGame, normalizeSearch } from './search.js';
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

const broad = new Set(['action', 'adventure', 'indie', 'simulator', 'casual', 'open world']);
const concreteMechanics: [string, RegExp][] = [
  ['deck building', /\bdeck[ -]?build(?:ing|er)?\b/i],
  ['turn-based tactics', /\bturn[ -]based (?:strategy|tactics|combat)\b/i],
  ['roguelike runs', /\brogue[ -]?(?:like|lite)s?\b/i],
  ['puzzle platforming', /\bpuzzle[ -]platform(?:er|ing)?\b/i],
  ['metroidvania exploration', /\bmetroidvania\b/i],
  ['survival and crafting', /\bsurvival[ -]craft(?:ing)?\b|\bsurvival\b[^.!?]{0,45}\bcraft(?:ing)?\b/i],
  ['first-person shooting', /\bfirst[ -]person shoot(?:er|ing)\b/i],
  ['stealth', /\bstealth (?:action|game|mechanics)\b/i],
  ['rhythm gameplay', /\brhythm (?:game|action|mechanics)\b/i],
  ['city building', /\bcity[ -]build(?:ing|er)?\b/i],
  ['farming simulation', /\bfarming (?:sim|simulation|game)\b/i],
];
const tags = (value: unknown) => new Set(Array.isArray(value)
  ? value.filter((item): item is string => typeof item === 'string').slice(0, 64).map(item => normalizeSearch(item.slice(0, 120))).filter(Boolean) : []);
const intersect = (a: ReadonlySet<string>, b: ReadonlySet<string>) => [...a].filter(key => b.has(key));
const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const avg = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

function describe(game: Game) {
  const meta = game.meta;
  const genres = tags(meta?.genres);
  const specific = new Set([...genres].filter(genre => !broad.has(genre)));
  const mechanics = tags(meta?.mechanics);
  const summary = typeof meta?.summary === 'string' ? meta.summary.slice(0, 2400) : '';
  for (const [tag, pattern] of concreteMechanics) if (pattern.test(summary)) mechanics.add(tag);
  const franchises = tags(Array.isArray(meta?.franchiseDetails) && meta.franchiseDetails.length
    ? meta.franchiseDetails.map(item => item?.name) : meta?.franchises);
  const modes = tags(meta?.gameModes);
  const views = tags(meta?.perspectives);
  const themes = new Set([...tags(meta?.themes), ...tags(meta?.recommendationThemes)]);
  const similar = tags(meta?.similarGameIds);
  const developers = tags(meta?.developers);
  const platforms = tags(meta?.platforms);
  const votes = typeof meta?.igdbRatingCount === 'number' && Number.isFinite(meta.igdbRatingCount)
    ? Math.max(0, meta.igdbRatingCount) : 0;
  const raw = typeof meta?.igdbRating === 'number' ? meta.igdbRating : meta?.rating;
  const rating = typeof raw === 'number' && Number.isFinite(raw) && raw > 0 && raw <= 100
    ? (meta?.igdbRating === undefined && raw <= 5 ? raw * 20 : raw) : undefined;
  const year = Number.parseInt(meta?.released || '', 10) || 0;
  const art = Boolean(coverUrl(meta?.image) || coverUrl(game.cover));
  // A handful of ratings should not outrank a well-supported match.
  const confidence = votes / (votes + 45);
  const volume = clamp(Math.log10(1 + votes) / 3.5);
  const quality = volume * .7 + (rating === undefined ? 0 : (rating - 72) / 30 * confidence * .23) +
    (art ? .10 : 0) + (year ? .04 : 0);
  return { genres, specific, mechanics, franchises, modes, views, themes, similar, developers, platforms, rating, votes, year, art, quality };
}

type Descriptor = ReturnType<typeof describe>;
function relation(game: Game, a: Descriptor, seed: Game, b: Descriptor) {
  const franchise = intersect(a.franchises, b.franchises).length > 0;
  const linked = a.similar.has(normalizeSearch(seed.id)) || b.similar.has(normalizeSearch(game.id));
  const mechanics = intersect(a.mechanics, b.mechanics);
  const specific = intersect(a.specific, b.specific).length;
  const theme = intersect(a.themes, b.themes).length > 0;
  const mode = intersect(a.modes, b.modes).length > 0;
  const view = intersect(a.views, b.views).length > 0;
  const dev = intersect(a.developers, b.developers).length > 0;
  const platforms = intersect(a.platforms, b.platforms).length > 0;
  const nearbyEra = a.year && b.year && Math.abs(a.year - b.year) <= 7;
  // A generic genre or theme by itself never counts as a personal match.
  const informative = linked || franchise || mechanics.length > 0 ||
    (specific >= 2 && (theme || view || mode || a.votes >= 30)) ||
    (specific > 0 && (dev || (theme && (view || mode))));
  const value = Math.min(1.6, (linked ? .80 : 0) + (franchise ? .68 : 0) + Math.min(.78, mechanics.length * .46) +
    Math.min(.28, specific * .14) + (theme ? .13 : 0) + (mode ? .055 : 0) + (view ? .055 : 0) +
    (specific && dev ? .27 : 0) + (intersect(a.genres, b.genres).length ? .04 : 0) +
    (platforms ? .035 : 0) + (nearbyEra ? .025 : 0));
  const reason = linked ? 'Similar to ' : franchise ? 'Same series as ' :
    mechanics.length ? 'Shares ' + mechanics[0] + ' with ' : 'Similar gameplay to ';
  return { informative, value, reason, strong: linked || franchise || mechanics.length >= 2 };
}

function visibleEditions(rows: DiscoveryRecommendation[], cap = discoveryRailLimit) {
  const exactTitles = new Set<string>();
  const visibleGroups = new Set<string>();
  const output: DiscoveryRecommendation[] = [];
  for (const item of rows) {
    const game = item.game;
    const title = normalizeSearch(game.name);
    const edition = distinctEdition(game.meta?.label || '', game.name);
    const base = title.replace(/ (?:remake|remastered|remaster|definitive edition|enhanced edition|hd|nintendo switch 2 edition)$/i, '');
    const group = edition ? base : title;
    if (exactTitles.has(title) || visibleGroups.has(group)) continue;
    exactTitles.add(title);
    visibleGroups.add(group);
    output.push(item);
    if (output.length >= cap) break;
  }
  return output;
}

export function exactDiscoveryRecommendations(
  pool: readonly Game[], favorites: ReadonlySet<string>, reviews: readonly ReviewTaste[],
  excluded: ReadonlySet<string>,
): { items: DiscoveryRecommendation[]; personalized: boolean } {
  const exact = new Map(pool.filter(game => game.id && validTitle(game.name, game.id)).map(game => [game.id, game]));
  const byReview = new Map<string, number[]>();
  for (const review of reviews) {
    if (review.score === null || !Number.isFinite(review.score)) continue;
    byReview.set(review.id, [...(byReview.get(review.id) ?? []), review.score]);
  }
  const history = [...byReview.values()].map(avg);
  const baseline = history.length > 1 ? avg(history) : 75;
  const seeds = [...new Set([...byReview.keys(), ...favorites])].flatMap(id => {
    const game = exact.get(id);
    if (!game) return [];
    const score = byReview.has(id) ? avg(byReview.get(id)!) : undefined;
    const weight = favorites.has(id) ? 1.5 : score === undefined ? 0 :
      clamp((score - 76) / 23 * .77 + (score - baseline) / 30 * .23 + (score >= 84 ? .27 : 0), -1, 1.12);
    return weight ? [{ game, fields: describe(game), weight }] : [];
  });
  const positive = seeds.filter(seed => seed.weight >= .17).sort((a, b) => b.weight - a.weight || a.game.id.localeCompare(b.game.id)).slice(0, 16);
  const negative = seeds.filter(seed => seed.weight < -.15).sort((a, b) => a.weight - b.weight || a.game.id.localeCompare(b.game.id)).slice(0, 7);
  const blocked = new Set([...excluded, ...favorites, ...reviews.map(review => review.id)]);
  const candidates = [...exact.values()].filter(game => !blocked.has(game.id) && !game.exactOnly &&
    !game.meta?.excludedFromSearch && eligibleRelease(game.meta?.label, game.name) && !isPromotionalBrowserGame(game.name, game.meta));
  const ranked = candidates.map(game => {
    const fields = describe(game);
    const matches = positive.map(seed => ({ ...relation(game, fields, seed.game, seed.fields), seed }))
      .filter(match => match.informative && (match.strong || fields.votes >= 12 || (fields.rating ?? 0) >= 76))
      .map(match => ({ ...match, fit: match.value * match.seed.weight }))
      .sort((a, b) => b.fit - a.fit || a.seed.game.id.localeCompare(b.seed.game.id));
    const closest = matches[0];
    const affinity = (closest?.fit ?? 0) + (matches[1]?.fit ?? 0) * .22 + (matches[2]?.fit ?? 0) * .09;
    const aversion = Math.max(0, ...negative.map(seed => {
      const dislike = relation(game, fields, seed.game, seed.fields);
      return (dislike.informative ? dislike.value : dislike.value * .32) * -seed.weight;
    }));
    return { game, closest, fields, aversion, relevance: affinity + fields.quality * .34 - aversion * .72 };
  });
  const order = (a: {game: Game}, b: {game: Game}) => a.game.id.localeCompare(b.game.id);
  const personal = ranked.filter(row => row.closest && row.closest.fit >= .26 &&
    row.relevance >= .32 && (row.fields.art || row.fields.votes >= 120 || row.closest.strong))
    .sort((a, b) => b.relevance - a.relevance || order(a, b));
  if (personal.length) return { personalized: true, items: visibleEditions(personal.map(({ game, closest }) => ({
    game, reason: closest!.reason + closest!.seed.game.name,
  }))) };
  const general = ranked.filter(row => row.fields.art && (row.fields.rating === undefined || row.fields.rating >= 55) &&
    (row.fields.votes >= 30 || (row.fields.votes >= 8 && (row.fields.rating ?? 0) >= 78)))
    .sort((a, b) => (b.fields.quality - b.aversion * .44) - (a.fields.quality - a.aversion * .44) || order(a, b));
  return { personalized: false, items: visibleEditions(general.map(({ game }) => ({ game }))) };
}

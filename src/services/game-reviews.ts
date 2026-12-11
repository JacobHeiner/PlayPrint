import { score } from '../domain/scoring.js';
import type { ActivityPost, Game, SavedReview } from '../domain/models.js';
import { correctedReviewSourceIds, historicalReviewDisplayDecision, reviewGameIds, sameGameTitle } from '../domain/game-reviews.js';
import { catalog, canonical, catalogAliases, fetchGameMatches, gameKey, mapGameMatches } from './catalog.js';
import { publicFeed } from './community-feed.js';
import { errorCode } from './firebase-types.js';
import { fs } from './profiles.js';
import { activityPost } from './review-feeds.js';
import { readActivityAudience } from './activity-visibility.js';
import { createGameActivityPageReader, gameActivityPageSize } from './game-activity-pages.js';
import { session } from './runtime.js';

// Keep saved/post IDs immutable. Only the game page uses these additional
// proven associations; existing achievement comparison inputs are unchanged.
function displayReviewIds(game: Game, ids: readonly string[]) {
  return [...new Set([...ids, ...catalogAliases(game.id, game.name)])];
}

export function gameReviewsFor(game: Game, reviews: SavedReview[], ids = reviewGameIds(game, catalog, canonical), forDisplay = true) {
  const matchingIds = new Set(forDisplay ? displayReviewIds(game, ids) : ids);
  const ambiguous = catalog.filter(candidate => candidate.id.startsWith('igdb:') && sameGameTitle(candidate.name, game.name))
    .some(candidate => !matchingIds.has(candidate.id));
  return reviews.filter(review => {
    const corrected = forDisplay ? historicalReviewDisplayDecision(review, game) : undefined;
    if (corrected !== undefined) return corrected;
    const id = gameKey(review);
    return matchingIds.has(id) || (!ambiguous && id.startsWith('custom:') && sameGameTitle(review.name, game.name));
  });
}

export function personalGameScore(reviews: SavedReview[]) {
  const scores = reviews.map(score).filter((value): value is number => value !== null && Number.isFinite(value));
  return scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : null;
}

export interface GameReviews {
  ids: string[];
  evidenceIds: string[];
  evidencePosts: ActivityPost[];
  posts: ActivityPost[];
  statusPosts: ActivityPost[];
  metadataGame?: Game;
}

const cache = new Map<string, { request: Promise<GameReviews>; expires: number }>();
let readPage = createGameActivityPageReader();

export function invalidateGameReviews() {
  cache.clear();
  readPage = createGameActivityPageReader();
}

export function reviewsForGame(game: Game, forDisplay = false) {
  const legacy = reviewGameIds(game, catalog, canonical);
  const known = forDisplay ? displayReviewIds(game, legacy) : legacy;
  const lookup = !legacy.some(id => id.startsWith('igdb:')) && Boolean(game.name.trim()) && game.name !== game.id;
  const viewer = session.uid;
  const key = JSON.stringify([viewer, game.id, forDisplay, legacy.slice().sort(), known.slice().sort()]);
  const previous = cache.get(key);
  if (previous && Date.now() < previous.expires) return previous.request;
  const readCurrentPage = readPage;
  const request = (async () => {
    let evidenceIds = legacy;
    let ids = known;
    let candidates = catalog;
    if (lookup) {
      try {
        const matches = mapGameMatches(await fetchGameMatches(game.name, game.name.trim().toLowerCase()))
          .filter(candidate => sameGameTitle(candidate.name, game.name));
        candidates = [...catalog, ...matches];
        evidenceIds = reviewGameIds(game, candidates, canonical);
        ids = forDisplay ? displayReviewIds(game, evidenceIds) : evidenceIds;
      } catch (error) {
        console.warn('Game identity lookup', errorCode(error));
      }
    }
    const posts = new Map<string, ActivityPost>();
    const correctedPosts = new Map<string, ActivityPost>();
    const evidencePosts = new Map<string, ActivityPost>();
    const statusPosts = new Map<string, ActivityPost>();
    const displayIds = new Set(ids);
    const evidence = new Set(evidenceIds);
    const fetchIds = [...new Set([...ids, ...(forDisplay ? correctedReviewSourceIds(game) : [])])];
    for (let i = 0; i < fetchIds.length; i += 30) {
      const exactBatch = fetchIds.slice(i, i + 30);
      let page = await readCurrentPage(fs, publicFeed, viewer, exactBatch);
      for (;;) {
        for (const doc of page.docs) {
          const post = activityPost(doc);
          if (post.type === 'status' && displayIds.has(post.gameId) && post.authorId && Number.isFinite(post.time))
            statusPosts.set(doc.id, post);
          if (post.type === 'review' && typeof post.score === 'number' && Number.isFinite(post.score) &&
              post.score >= 0 && post.score <= 102 && Number.isFinite(post.time)) {
            if (evidence.has(post.gameId)) evidencePosts.set(doc.id, post);
            const corrected = forDisplay ? historicalReviewDisplayDecision(post, game) : undefined;
            if (corrected ?? displayIds.has(post.gameId)) {
              if (corrected && post.gameId !== game.id) correctedPosts.set(doc.id, post);
              else posts.set(doc.id, post);
            }
          }
        }
        if (page.size < gameActivityPageSize) break;
        page = await readCurrentPage(fs, publicFeed, viewer, exactBatch, page.docs.at(-1)!);
      }
    }
    // A public copy may linger while its author changes review visibility.
    // Revalidate only the rows newly attached by the correction, following
    // the same audience policy used by Explore without changing raw evidence.
    const authors = [...new Set([...correctedPosts.values()].flatMap(post => post.authorId ? [post.authorId] : []))];
    const publiclyVisible = new Set<string>();
    for (let i = 0; i < authors.length; i += 6) {
      await Promise.all(authors.slice(i, i + 6).map(async author => {
        try {
          const settings = await readActivityAudience(fs, publicFeed.firestore, author, 'reviews');
          if (settings.audience === 'public' && !settings.moving) publiclyVisible.add(author);
        } catch {
          // Unknown or denied audience must not expose an additional review.
        }
      }));
    }
    for (const [id, post] of correctedPosts) {
      if (post.authorId && publiclyVisible.has(post.authorId)) posts.set(id, post);
    }
    const metadataGame = candidates.find(candidate => candidate.id.startsWith('igdb:') &&
      ids.includes(candidate.id) && candidate.meta);
    const latest = (a: ActivityPost, b: ActivityPost) => b.time - a.time || (a.postId ?? '').localeCompare(b.postId ?? '');
    return {
      ids,
      evidenceIds,
      evidencePosts: [...evidencePosts.values()].sort(latest),
      metadataGame,
      posts: [...posts.values()].sort(latest),
      statusPosts: [...statusPosts.values()],
    };
  })();
  const entry = { request, expires: Infinity };
  cache.set(key, entry);
  if (cache.size > 24) cache.delete(cache.keys().next().value!);
  void request.then(() => { entry.expires = Date.now() + 60000; }, () => {
    if (cache.get(key) === entry) cache.delete(key);
  });
  return request;
}

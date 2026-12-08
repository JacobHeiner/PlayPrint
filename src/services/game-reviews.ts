import { score } from '../domain/scoring.js';
import type { ActivityPost, Game, SavedReview } from '../domain/models.js';
import { reviewGameIds, sameGameTitle } from '../domain/game-reviews.js';
import { catalog, canonical, catalogAliases, fetchGameMatches, gameKey, mapGameMatches } from './catalog.js';
import { publicFeed } from './community-feed.js';
import { errorCode } from './firebase-types.js';
import { fs } from './profiles.js';
import { activityPost } from './review-feeds.js';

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
  posts: ActivityPost[];
  statusPosts: ActivityPost[];
  metadataGame?: Game;
}

const cache = new Map<string, { request: Promise<GameReviews>; expires: number }>();
const pageSize = 100;

export function invalidateGameReviews() {
  cache.clear();
}

export function reviewsForGame(game: Game, forDisplay = false) {
  const legacy = reviewGameIds(game, catalog, canonical);
  const known = forDisplay ? displayReviewIds(game, legacy) : legacy;
  const lookup = !legacy.some(id => id.startsWith('igdb:')) && Boolean(game.name.trim()) && game.name !== game.id;
  const key = JSON.stringify([forDisplay, legacy.slice().sort(), known.slice().sort()]);
  const previous = cache.get(key);
  if (previous && Date.now() < previous.expires) return previous.request;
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
    const statusPosts = new Map<string, ActivityPost>();
    for (let i = 0; i < ids.length; i += 30) {
      const byGame = fs.query(publicFeed, fs.where('gameId', 'in', ids.slice(i, i + 30)), fs.orderBy(fs.documentId()));
      let page = await fs.getDocsFromServer(fs.query(byGame, fs.limit(pageSize)));
      for (;;) {
        for (const doc of page.docs) {
          const post = activityPost(doc);
          if (post.type === 'status' && post.authorId && Number.isFinite(post.time)) statusPosts.set(doc.id, post);
          if (post.type === 'review' && typeof post.score === 'number' && Number.isFinite(post.score) &&
              post.score >= 0 && post.score <= 102 && Number.isFinite(post.time)) posts.set(doc.id, post);
        }
        if (page.size < pageSize) break;
        page = await fs.getDocsFromServer(fs.query(byGame, fs.startAfter(page.docs.at(-1)!), fs.limit(pageSize)));
      }
    }
    const metadataGame = candidates.find(candidate => candidate.id.startsWith('igdb:') &&
      ids.includes(candidate.id) && candidate.meta);
    return {
      ids,
      evidenceIds,
      metadataGame,
      posts: [...posts.values()].sort((a, b) => b.time - a.time || (a.postId ?? '').localeCompare(b.postId ?? '')),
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

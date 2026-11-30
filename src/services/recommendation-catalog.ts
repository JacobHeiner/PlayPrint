import { mergeGameMetadata } from '../domain/game-metadata.js';
import type { ActivityPost } from '../domain/models.js';
import { recommendGames } from '../domain/recommendations.js';
import { score } from '../domain/scoring.js';
import { reviewLibrary } from '../state/review-library.js';
import { catalog, gameFor, gameKey, mapGameMatches } from './catalog.js';
import { recommendationSeeds } from './recommendation-seeds.js';

const seeds = new Map(mapGameMatches(recommendationSeeds).map(game => [game.id, game]));

export const searchableRecommendations = [...seeds.values()];

export function recommendationGame(id: string) {
  const seed = seeds.get(id);
  const local = gameFor(id);
  return local && seed ? mergeGameMetadata(local, seed) : local ?? seed;
}

export function personalizedRecommendations(posts: ActivityPost[], currentUser?: string) {
  const pool = new Map(seeds);
  for (const game of catalog) {
    const seed = seeds.get(game.id);
    pool.set(game.id, seed ? mergeGameMetadata(game, seed) : game);
  }
  return recommendGames([...pool.values()], reviewLibrary.library.map(review => ({
    id: gameKey(review),
    name: review.name,
    score: score(review),
  })), posts, currentUser);
}

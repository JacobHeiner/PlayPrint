import type { PreferenceDraft, ReviewDraft, ReviewSort, SavedReview } from '../domain/models.js';
import { score, storeScoreValues } from '../domain/scoring.js';
import { gameKey } from '../services/catalog.js';
import { readPref, writePref } from '../services/preferences.js';

const reviewsKey = 'playprint.reviews.v1';
export const reviewLibrary: { library: SavedReview[]; sort: ReviewSort } = { library: [], sort: 'recent' };

export function persist(preserveScores = false) {
  if (!preserveScores) reviewLibrary.library.forEach(storeScoreValues);
  const saved = writePref(reviewsKey, reviewLibrary.library);
  if (!saved) alert('Local storage unavailable. Reviews will not survive closing this page.');
  return saved;
}

export function isPlatformOnlyReviewEdit(draft: ReviewDraft, previous?: SavedReview) {
  if (!previous || (previous.platform ?? null) === (draft.platform ?? null)) return false;
  // Existing edits start from a clone of the stored record. A change limited
  // to platform metadata must not re-enter the scoring confirmation flow.
  const { platform: _oldPlatform, ...stored } = previous;
  const { platform: _newPlatform, ...next } = draft;
  const stableJSON = (record: typeof stored | typeof next) =>
    JSON.stringify(Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b))));
  return stableJSON(stored) === stableJSON(next);
}

// Ranking projection: one entry per game, derived from individual reviews.
interface RankedGame<T extends ReviewDraft> {
  id: string;
  name: string;
  reviews: T[];
  score: number;
}

export function combined(): RankedGame<SavedReview>[];
export function combined<T extends ReviewDraft>(reviews: T[]): RankedGame<T>[];
export function combined(reviews: ReviewDraft[] = reviewLibrary.library): RankedGame<ReviewDraft>[] {
  const byGame = new Map<string, ReviewDraft[]>();
  for (const review of reviews) {
    const id = gameKey(review);
    const existing = byGame.get(id);
    if (existing) existing.push(review);
    else byGame.set(id, [review]);
  }
  return [...byGame]
    .map(([id, reviews]) => ({
      id,
      name: reviews[0].name,
      reviews,
      score: reviews.reduce((total, review) => total + (score(review) ?? 0), 0) / reviews.length,
    }))
    .sort((a, b) => b.score - a.score);
}

export function loadReviewLibrary() {
  const saved = readPref<SavedReview[]>(reviewsKey, []);
  const deleted = new Set(readPref<string[]>('playprint.deletedReviewIds', []));
  reviewLibrary.library = Array.isArray(saved)
    ? saved.filter(
        (review) =>
          review &&
          review.id &&
          !deleted.has(review.id) &&
          typeof review.name === 'string' &&
          Array.isArray(review.weights) &&
          Array.isArray(review.details),
      )
    : [];
}

export function loadReviewDraft(): PreferenceDraft | null {
  const draft = readPref<PreferenceDraft | null>('playprint.draft.v1', null);
  return draft?.d?.name && ['overall', 'group', 'bonus', 'writing'].includes(draft.stage) ? draft : null;
}

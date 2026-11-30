import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ExploreReviews } from '../domain/explore.js';
import { igdbId } from '../domain/game-metadata.js';
import { gameFor, recoverGameMetadata } from './catalog.js';
import { publicFeed } from './community-feed.js';
import { fs } from './profiles.js';
import { activityPost } from './review-feeds.js';

const pageSize = 120;
export const exploreResultsPerPage = 30;

export class ExploreCatalog {
  reviews = new ExploreReviews();
  more = true;
  private cursor?: QueryDocumentSnapshot<DocumentData>;
  private attempted = new Set<string>();

  async scan() {
    if (!publicFeed) throw new Error('Community reviews are still connecting');
    const after = this.cursor ? [fs.startAfter(this.cursor)] : [];
    const page = await fs.getDocsFromServer(fs.query(publicFeed, fs.orderBy('time', 'desc'),
      ...after, fs.limit(pageSize)));
    for (const doc of page.docs) this.reviews.add(activityPost(doc));
    this.cursor = page.docs.at(-1) ?? this.cursor;
    this.more = page.size === pageSize;
  }

  popularity(id: string) {
    const value = gameFor(id)?.meta?.igdbRatingCount;
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
  }

  private gemCandidates() {
    // Include unknowns in this pass only to find which high scoring games merit a lookup.
    return this.reviews.results('gems', id => this.popularity(id) ??
      (igdbId(id) !== undefined && !this.attempted.has(id) ? 0 : undefined))
      .filter(row => this.popularity(row.id) === undefined);
  }

  get moreGemMetadata() {
    return this.gemCandidates().length > 0;
  }

  async loadGemMetadata() {
    const candidates = this.gemCandidates().slice(0, 12);
    await Promise.all(candidates.map(({ id, name }) => {
      this.attempted.add(id);
      return recoverGameMetadata(id, name, true);
    }));
  }
}

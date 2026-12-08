import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type { ActivityPost } from '../domain/models.js';
import { readActivityAudience } from './activity-visibility.js';
import { errorCode, type CollectionReference, type FirestoreApi } from './firebase-types.js';
import { activityPost, popularActivitySampleSize } from './review-feeds.js';

export const exploreReviewPageSize = 15;
const maxWindowsPerPage = 2;

export class ExplorePublicReviews {
  private cursor?: QueryDocumentSnapshot<DocumentData>;
  private pending: ActivityPost[] = [];
  private ended = false;

  constructor(private fs: FirestoreApi, private activity: CollectionReference) {}

  get more() { return this.pending.length > 0 || !this.ended; }

  async page(size = exploreReviewPageSize): Promise<ActivityPost[]> {
    const { fs, activity } = this;
    // Commit the cursor, not just the rows, only after the whole window has been
    // classified. A transient permission read error is then safe to retry.
    let cursor = this.cursor;
    let ended = this.ended;
    const pending = [...this.pending];
    const authors = new Map<string, Promise<boolean>>();
    const isPublic = (uid: string) => {
      let result = authors.get(uid);
      if (!result) {
        result = readActivityAudience(fs, activity.firestore, uid, 'reviews')
          .then(({ audience, moving }) => audience === 'public' && !moving)
          .catch(error => {
            if (errorCode(error) === 'permission-denied') return false;
            throw error;
          });
        authors.set(uid, result);
      }
      return result;
    };
    for (let i = 0; pending.length < size && !ended && i < maxWindowsPerPage; i++) {
      // Match the app's existing single-field chronological public-activity query.
      // Filtering type locally avoids a new composite index or reading any archives.
      const snapshot = await fs.getDocsFromServer(fs.query(activity, fs.orderBy('time', 'desc'),
        ...(cursor ? [fs.startAfter(cursor)] : []), fs.limit(popularActivitySampleSize)));
      const candidates = snapshot.docs.map(activityPost).filter(row =>
        row.type === 'review' && row.authorId && row.postId && Number.isFinite(row.time));
      for (let first = 0; first < candidates.length; first += 8) {
        const batch = candidates.slice(first, first + 8);
        const visible = await Promise.all(batch.map(row => isPublic(row.authorId!)));
        pending.push(...batch.filter((_, index) => visible[index]));
      }
      cursor = snapshot.docs.at(-1) ?? cursor;
      ended = snapshot.size < popularActivitySampleSize;
    }
    // Buffered surplus stays chronological and must still be public when mounted.
    const displayed = pending.slice(0, size);
    const valid: ActivityPost[] = [];
    for (let first = 0; first < displayed.length; first += 8) {
      const batch = displayed.slice(first, first + 8);
      const visible = await Promise.all(batch.map(row => isPublic(row.authorId!)));
      valid.push(...batch.filter((_, index) => visible[index]));
    }
    this.pending = pending.slice(size);
    this.cursor = cursor;
    this.ended = ended;
    return valid;
  }
}

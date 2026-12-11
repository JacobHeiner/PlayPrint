import type { DocumentData, QueryDocumentSnapshot, QuerySnapshot } from 'firebase/firestore';
import { coalesceRead } from '../state/in-flight.js';
import type { CollectionReference, FirestoreApi } from './firebase-types.js';

export const gameActivityPageSize = 100;

// Share only overlapping server requests to the same public collection.
// Don't retain snapshots, combine editions, or cache authorization decisions.
export function createGameActivityPageReader() {
  const pendingByFeed = new WeakMap<CollectionReference, Map<string, Promise<QuerySnapshot<DocumentData>>>>();
  return (
    fs: FirestoreApi,
    feed: CollectionReference,
    viewer: string | null,
    exactIds: readonly string[],
    after?: QueryDocumentSnapshot<DocumentData>,
  ) => {
    let pending = pendingByFeed.get(feed);
    if (!pending) pendingByFeed.set(feed, pending = new Map());
    // The cursor's only ordering field is the document ID in this collection.
    const key = JSON.stringify([viewer, [...exactIds].sort(), after?.id ?? null]);
    return coalesceRead(pending, key, () => {
      const base = fs.query(feed, fs.where('gameId', 'in', exactIds), fs.orderBy(fs.documentId()));
      const cursor = after ? [fs.startAfter(after)] : [];
      return fs.getDocsFromServer(fs.query(base, ...cursor, fs.limit(gameActivityPageSize)));
    });
  };
}

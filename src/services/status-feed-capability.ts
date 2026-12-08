import type { Firestore, FirestoreApi } from './firebase-types.js';
import { errorCode } from './firebase-types.js';

let available = false;
let pending: Promise<boolean> | undefined;

export function hasStatusFeedSharing() {
  return available;
}

/** Rules authorize a get of this reserved path; no production document is created. */
export function checkStatusFeedSharing(fs: FirestoreApi, db: Firestore) {
  if (pending) return pending;
  pending = fs.getDocFromServer(fs.doc(db, 'apps', 'playprint', 'featureRules', 'statusFeedSharing'))
    .then(() => available = true, error => {
      if (errorCode(error) === 'permission-denied') available = false;
      return available;
    })
    .finally(() => { pending = undefined; });
  return pending;
}

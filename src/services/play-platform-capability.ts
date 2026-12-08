import { normalizePlayPlatform } from '../domain/play-platform.js';
import { errorCode, type Firestore, type FirestoreApi } from './firebase-types.js';

let confirmed = false;
let checking: Promise<boolean> | undefined;
let nextCheck = 0;
export function checkPlayPlatformPublication(fs: FirestoreApi, db: Firestore): Promise<boolean> {
  if (confirmed) return Promise.resolve(true);
  if (checking) return checking;
  if (Date.now() < nextCheck) return Promise.resolve(false);
  checking = fs.getDocFromServer(fs.doc(db, 'apps', 'playprint', 'featureRules', 'playPlatformV1'))
    .then(() => confirmed = true, reason => {
      nextCheck = Date.now() + (errorCode(reason) === 'permission-denied' ? 60_000 : 15_000);
      return false;
    }).finally(() => { checking = undefined; });
  return checking;
}

export function publishedPlayPlatform(platform: unknown, available: boolean): { platform?: string | null } {
  if (!available) return {};
  if (platform === null) return { platform: null };
  const name = normalizePlayPlatform(platform);
  return name ? { platform: name } : {};
}

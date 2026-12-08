import type { ActivityPost } from '../domain/models.js';
import { averageReportedPlaytime, minimumReportedPlaytimePlayers, publicPlaytimeReports } from '../domain/reported-playtime.js';
import { readActivityAudience } from './activity-visibility.js';
import { catalogCanonicalId } from './catalog.js';
import { errorCode, type Firestore, type FirestoreApi } from './firebase-types.js';

const maxAudienceReads = 48;
const maxParallel = 6;

/** Reuse already loaded public game-page rows. Never query private source data or make a feed-wide scan. */
export async function reportedPlaytimeForEdition(fs: FirestoreApi, db: Firestore,
  edition: string, name: string | undefined, rows: readonly ActivityPost[], active: () => boolean) {
  const id = catalogCanonicalId(edition, name);
  const report = publicPlaytimeReports(rows, id, catalogCanonicalId);
  if (new Set(report.map(x => x.authorId)).size < minimumReportedPlaytimePlayers || report.length > maxAudienceReads) return undefined;
  const permitted: typeof report = [];
  for (let index = 0; index < report.length; index += maxParallel) {
    if (!active()) return undefined;
    const batch = await Promise.all(report.slice(index,index + maxParallel).map(async row => {
      try {
        const settings = await readActivityAudience(fs,db,row.authorId,row.section);
        return settings.audience === 'public' && !settings.moving ? row : null;
      } catch (error) {
        if (errorCode(error) === 'permission-denied') return null;
        throw error;
      }
    })).catch(() => undefined);
    if (!batch || !active()) return undefined;
    permitted.push(...batch.filter(row => row !== null));
  }
  return averageReportedPlaytime(permitted);
}

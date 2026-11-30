import type { Firestore, FirestoreApi } from './firebase-types.js';
import { errorCode } from './firebase-types.js';

export const backlogKey = 'playprint.backlog.v1';
export const audiences = ['private', 'friends', 'public'] as const;
export type Audience = typeof audiences[number];

function section(fs: FirestoreApi, db: Firestore, uid: string) {
  return fs.doc(db, 'apps', 'playprint', 'profileSections', uid, 'sections', 'backlog');
}

function audienceOf(value: unknown): Audience {
  return audiences.find(audience => audience === value) ?? 'private';
}

function gameIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.flatMap(item => {
    const id = typeof item === 'string' ? item : item?.gameId || item?.id;
    return typeof id === 'string' && id.length > 0 && id.length <= 300 ? [id] : [];
  }))];
}

export async function backlogAudience(fs: FirestoreApi, db: Firestore, uid: string) {
  const snapshot = await fs.getDocFromServer(section(fs, db, uid));
  return audienceOf(snapshot.data()?.audience);
}

export async function readSharedBacklog(fs: FirestoreApi, db: Firestore, uid: string) {
  try {
    const snapshot = await fs.getDocFromServer(section(fs, db, uid));
    return snapshot.exists() ? gameIds(snapshot.data()?.content?.games) : null;
  } catch (error) {
    if (errorCode(error) === 'permission-denied') return null;
    throw error;
  }
}

export async function syncBacklogSection(fs: FirestoreApi, db: Firestore, uid: string, selected?: Audience) {
  const ref = section(fs, db, uid);
  return fs.runTransaction(db, async transaction => {
    const existing = await transaction.get(ref);
    const audience = selected ?? audienceOf(existing.data()?.audience);
    if (audience === 'private') {
      if (existing.exists() && selected) transaction.delete(ref);
      return;
    }
    const source = await transaction.get(fs.doc(db, 'apps', 'playprint', 'users', uid, 'preferences', backlogKey));
    const games = gameIds(JSON.parse(source.data()?.value ?? '[]'));
    const previous = existing.data();
    if (previous?.audience === audience && JSON.stringify(previous.content?.games) === JSON.stringify(games)) return;
    transaction.set(ref, { audience, content: { games } });
  });
}

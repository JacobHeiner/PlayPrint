import type { ActivityPost } from '../domain/models.js';
import { isDeletionAwareStatusPost } from './activity-sync.js';
import { activitySectionRef, readActivityAudience } from './activity-visibility.js';
import { errorCode, type Firestore, type FirestoreApi } from './firebase-types.js';

export interface SharedStatusPost extends ActivityPost {
  type: 'status';
  feedShared: true;
}

/**
 * Recheck the current audience and exact server copy on each open. Never fall back
 * to a local timeline entry, a different game entry, a transition, or a review.
 */
export async function readOwnedSharedStatus(fs: FirestoreApi, db: Firestore, uid: string, postId: string) {
  if (!uid || !postId || postId.length > 500 || postId.includes('/') ||
      !isDeletionAwareStatusPost({ type: 'status', authorId: uid, postId })) return null;
  try {
    const { audience, moving } = await readActivityAudience(fs, db, uid, 'activity');
    if (moving || audience === 'private') return null;
    const ref = audience === 'public'
      ? fs.doc(db, 'apps', 'playprint', 'activity', postId)
      : fs.doc(activitySectionRef(fs, db, uid, 'activity'), 'posts', postId);
    const snapshot = await fs.getDocFromServer(ref);
    const status = snapshot.exists() ? statusFromData(snapshot.data(), uid, postId) : null;
    if (!status) return null;
    // A public copy can remain briefly while an audience transition drains it.
    const latest = await readActivityAudience(fs, db, uid, 'activity');
    return !latest.moving && latest.audience === audience ? status : null;
  } catch (error) {
    if (errorCode(error) === 'permission-denied') return null;
    throw error;
  }
}

function statusFromData(data: { [key: string]: unknown }, uid: string, postId: string): SharedStatusPost | null {
  if (data.authorId !== uid || data.type !== 'status' || data.feedShared !== true ||
      typeof data.time !== 'number' || !Number.isFinite(data.time)) return null;
  // Take only display fields; the caller always uses the verified document ID.
  return {
    type: 'status', feedShared: true, postId, authorId: uid, time: data.time,
    name: typeof data.name === 'string' ? data.name : '',
    gameId: typeof data.gameId === 'string' ? data.gameId : '',
    action: typeof data.action === 'string' ? data.action : '',
    note: typeof data.note === 'string' ? data.note : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    ...(typeof data.icon === 'number' ? { icon: data.icon } : {}),
    ...(typeof data.color === 'string' ? { color: data.color } : {}),
    ...(typeof data.iconColor === 'string' ? { iconColor: data.iconColor } : {}),
    ...(typeof data.ringColor === 'string' ? { ringColor: data.ringColor } : {}),
  };
}

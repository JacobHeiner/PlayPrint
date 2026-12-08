import type { ActivityPost } from './models.js';

export type FriendGameStatus = 'Playing' | 'Playing Regularly' | 'Paused' | 'Completed' | 'Stopped';
export interface FriendGameActivityPost extends ActivityPost {
  status: FriendGameStatus;
}

const statusPriority: Record<FriendGameStatus, number> = {
  Playing: 0,
  'Playing Regularly': 1,
  Paused: 2,
  Completed: 3,
  Stopped: 4,
};
const completedWindow = 7 * 24 * 60 * 60 * 1000;
export const stoppedWindow = 30 * 24 * 60 * 60 * 1000;

export function friendGameStatus(post: ActivityPost): FriendGameStatus | null {
  const status = String(post.status || '').toLowerCase();
  if (status === 'playing' || status === 'currently playing') return 'Playing';
  if (status === 'playing regularly') return 'Playing Regularly';
  if (status === 'paused') return 'Paused';
  if (status === 'completed' || status === 'recently completed') return 'Completed';
  if (status === 'dropped' || status === 'stopped') return 'Stopped';

  const action = String(post.action || '').trim().toLowerCase();
  if (action === 'completed') return 'Completed';
  if (action === 'dropped' || action === 'stopped') return 'Stopped';
  if (action === 'paused' || action === 'paused playing') return 'Paused';
  if (action === 'playing regularly') return 'Playing Regularly';
  if (/playing|replaying/.test(action)) return 'Playing';
  return null;
}

export function selectFriendGameActivity(
  posts: ActivityPost[],
  friendIds: ReadonlySet<string>,
  gameIds: ReadonlySet<string>,
  now = Date.now(),
): FriendGameActivityPost[] {
  const latest = new Map<string, FriendGameActivityPost>();
  for (const post of posts) {
    const uid = post.authorId;
    if (post.type !== 'status' || !uid || !friendIds.has(uid) || !gameIds.has(post.gameId)) continue;
    const status = friendGameStatus(post);
    if (!status) continue;
    const time = Number(post.time);
    const hasTime = Number.isFinite(time) && time > 0 && time <= now + 300000;
    if (!hasTime) continue;
    const candidate = { ...post, status, ...(hasTime ? { time } : {}) } as FriendGameActivityPost;
    const previous = latest.get(uid);
    if (!previous || (hasTime && (!Number.isFinite(previous.time) || time > previous.time)) ||
        (time === previous.time && String(post.postId || post.id || '') > String(previous.postId || previous.id || ''))) {
      latest.set(uid, candidate);
    }
  }
  return [...latest.values()].filter(post =>
    (post.status !== 'Completed' || now - post.time <= completedWindow) &&
    (post.status !== 'Stopped' || now - post.time <= stoppedWindow),
  ).sort((a, b) =>
    statusPriority[a.status] - statusPriority[b.status] ||
    (Number.isFinite(b.time) ? b.time : 0) - (Number.isFinite(a.time) ? a.time : 0) ||
    String(a.authorId).localeCompare(String(b.authorId)),
  );
}

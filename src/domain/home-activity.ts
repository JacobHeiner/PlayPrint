import { isDeletionAwareStatusPost } from '../services/activity-sync.js';
import { newest } from './feed-order.js';
import { friendGameStatus } from './friend-game-activity.js';
import type { ActivityPost } from './models.js';

/** This validates presentation eligibility, not permission. Callers must authorize and fetch from the server. */
export function isSharedHomeStatus(post: ActivityPost, now = Date.now()) {
  return !post.local && post.feedShared === true && isDeletionAwareStatusPost(post) &&
    typeof post.gameId === 'string' && !!post.gameId.trim() && friendGameStatus(post) !== null &&
    Number.isFinite(post.time) && post.time > 0 && post.time <= now + 300_000;
}

/** Use exactly the eligible copies from current server streams. Never merge older cached snapshots here. */
export function chronologicalHomeActivity(rows: Iterable<ActivityPost>, now = Date.now()) {
  const statusesAndReviews = new Map<string, ActivityPost>();
  for (const post of rows) {
    if (!post.postId || !post.authorId || !Number.isFinite(post.time) ||
        (post.type !== 'review' && !isSharedHomeStatus(post, now))) continue;
    if (!statusesAndReviews.has(post.postId)) statusesAndReviews.set(post.postId, post);
  }
  return [...statusesAndReviews.values()].sort(newest);
}

/** Rank eligible activity from other accounts ahead of the viewer without disturbing either timeline. */
export function friendsFirstHomeActivity(rows: Iterable<ActivityPost>, viewer: string | null, now = Date.now()) {
  const ordered = chronologicalHomeActivity(rows, now);
  if (!viewer) return ordered;
  return [...ordered.filter(row => row.authorId !== viewer), ...ordered.filter(row => row.authorId === viewer)];
}

/** Collapsed stacks can grow without pushing the visible pagination sentinel
 * down. Permit one automatic page, then wait for real scroll progress. */
export function canAutoPageHomeFeed(previousScroll: number | undefined, currentScroll: number) {
  return Number.isFinite(currentScroll) && (previousScroll === undefined || currentScroll > previousScroll + 12);
}

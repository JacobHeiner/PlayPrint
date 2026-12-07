import type { ActivityPost } from './models.js';
import { isRolloutStatusPost } from '../services/activity-sync.js';

type Status = Pick<ActivityPost, 'gameId' | 'name' | 'time' | 'status' | 'action' | 'id' | 'postId'>;

const states: Record<string, string> = {
  'Currently Playing': 'Playing', 'Recently Completed': 'Completed',
  'Started playing': 'Playing', 'Resumed playing': 'Playing', 'Started playing again': 'Playing',
  'Started replaying': 'Playing', 'Paused playing': 'Paused', Completed: 'Completed', Dropped: 'Dropped',
};

export function profilePlayStatus(post: Pick<Status, 'status' | 'action'>) {
  return post.status ? states[post.status] || post.status : states[post.action || ''] || '';
}

export function canShowProfilePlaying(audience: string, mutual: boolean, moving = false) {
  return !moving && (audience === 'public' || (audience === 'friends' && mutual));
}

export function latestPlaying<T extends Status>(posts: readonly T[], include: (post: T) => boolean = () => true) {
  const seen = new Set<string>();
  return [...posts].sort((a, b) => b.time - a.time || (b.postId || b.id || '').localeCompare(a.postId || a.id || ''))
    .filter(post => {
      if (!post.gameId || !Number.isFinite(post.time) || seen.has(post.gameId)) return false;
      seen.add(post.gameId);
      return profilePlayStatus(post) === 'Playing' && include(post);
    });
}

export function sharedProfilePlaying(posts: readonly ActivityPost[], authorId: string, canView: boolean) {
  if (!canView) return [];
  // An older eligible play event must not override a newer paused or completed event.
  return latestPlaying(posts.filter(post => post.type === 'status' && post.authorId === authorId), isRolloutStatusPost);
}

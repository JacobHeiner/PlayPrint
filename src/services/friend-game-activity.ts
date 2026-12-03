import type { ActivityPost, PublicPlayerProfile } from '../domain/models.js';
import { selectFriendGameActivity, type FriendGameActivityPost } from '../domain/friend-game-activity.js';
import { scope } from './auth.js';
import { errorCode } from './firebase-types.js';
import { db, fs, loadPublicProfile, pp651Avatar, socialState } from './profiles.js';
import { activitySectionRef, readActivityAudience } from './activity-visibility.js';

export interface FriendGameActivity {
  uid: string;
  name: string;
  status: FriendGameActivityPost['status'];
  time?: number;
  avatar: string;
}

const cache = new Map<string, Promise<FriendGameActivity[]>>();
const chunks = <T>(values: T[], size: number) => Array.from({ length: Math.ceil(values.length / size) }, (_, i) => values.slice(i * size, (i + 1) * size));

function profileSnapshot(post: ActivityPost): PublicPlayerProfile {
  return {
    displayName: post.displayName || 'Player',
    icon: post.icon,
    color: post.color,
    iconColor: post.iconColor,
    ringColor: post.ringColor,
  };
}

export function loadFriendGameActivity(gameIds: string[], publicPosts: ActivityPost[]): Promise<FriendGameActivity[]> {
  if (!scope || !db || !fs || !gameIds.length || !socialState?.following || !socialState.followers) {
    return Promise.resolve([]);
  }
  const friends = [...socialState.following].filter(uid => uid !== scope && socialState.followers.has(uid)).sort();
  if (!friends.length) return Promise.resolve([]);
  const key = scope + ':' + [...new Set(gameIds)].sort().join(',') + ':' + friends.join(',');
  const existing = cache.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const profiles = new Map<string, PublicPlayerProfile>();
    for (const group of chunks(friends, 12)) {
      await Promise.all(group.map(async uid => {
        try {
          const profile = await loadPublicProfile(uid);
          if (profile) profiles.set(uid, profile);
        } catch (error) {
          console.warn('Friend game activity profile', errorCode(error));
        }
      }));
    }

    const friendSet = new Set(friends);
    const publicStatusAuthors = [...new Set(publicPosts
      .filter(post => post.type === 'status' && post.authorId && friendSet.has(post.authorId) &&
        profiles.get(post.authorId)?.visibility?.activity !== 'private')
      .map(post => post.authorId!))];
    const archiveCandidates = friends.filter(uid => profiles.get(uid)?.visibility?.activity === 'friends');
    const audienceCandidates = [...new Set([...publicStatusAuthors, ...archiveCandidates])];
    const currentAudiences = new Map<string, 'public' | 'friends'>();
    for (const group of chunks(audienceCandidates, 12)) {
      await Promise.all(group.map(async uid => {
        try {
          const { audience, moving } = await readActivityAudience(fs, db, uid, 'activity');
          if (!moving && audience !== 'private') currentAudiences.set(uid, audience);
        } catch (error) {
          // A private or unreadable activity section is not eligible for display.
          if (errorCode(error) !== 'permission-denied') console.warn('Friend game activity visibility', errorCode(error));
        }
      }));
    }

    const protectedPosts: ActivityPost[] = [];
    const privateActivityFriends = archiveCandidates.filter(uid => currentAudiences.get(uid) === 'friends');
    for (const group of chunks(privateActivityFriends, 8)) {
      await Promise.all(group.map(async uid => {
        const archive = fs.collection(activitySectionRef(fs, db, uid, 'activity'), 'posts');
        for (const ids of chunks([...new Set(gameIds)], 30)) {
          try {
            const snapshot = await fs.getDocsFromServer(fs.query(archive, fs.where('gameId', 'in', ids)));
            protectedPosts.push(...snapshot.docs.map(doc => ({ ...doc.data(), postId: doc.id }) as ActivityPost));
          } catch (error) {
            // Rules remain authoritative; private or otherwise inaccessible posts are omitted.
            console.warn('Friend game activity unavailable', errorCode(error));
          }
        }
      }));
    }

    const visiblePublicPosts = publicPosts.filter(post => post.authorId &&
      ['public', 'friends'].includes(currentAudiences.get(post.authorId) || ''));
    const selected = selectFriendGameActivity(
      [...visiblePublicPosts, ...protectedPosts], friendSet, new Set(gameIds),
    );
    return selected.map(post => {
      const profile = profiles.get(post.authorId!) || profileSnapshot(post);
      return {
        uid: post.authorId!,
        name: profile.displayName || post.displayName || 'Player',
        status: post.status,
        ...(Number.isFinite(post.time) && post.time > 0 ? { time: post.time } : {}),
        avatar: pp651Avatar(profile),
      };
    });
  })();
  cache.set(key, promise);
  void promise.then(() => {
    // Only deduplicate concurrent loads. Recheck server-side audience on every
    // later page visit so a recent privacy change cannot be masked by a result cache.
    if (cache.get(key) === promise) cache.delete(key);
  }, () => {
    if (cache.get(key) === promise) cache.delete(key);
  });
  if (cache.size > 60) cache.delete(cache.keys().next().value!);
  return promise;
}

import { friendGameActivityEvidence } from './friend-game-activity-loader.js';
import { keepSharedCurrentStatus } from './current-status-policy.js';
import { scope } from './auth.js';
import { errorCode } from './firebase-types.js';
import { db, fs, loadPublicProfile, pp651Avatar, socialState } from './profiles.js';
import { activitySectionRef, readActivityAudience } from './activity-visibility.js';
const inFlight = new WeakMap();
const chunks = (values, size) => Array.from({ length: Math.ceil(values.length / size) }, (_, i) => values.slice(i * size, (i + 1) * size));
function profileSnapshot(post) {
    return {
        displayName: post.displayName || 'Player',
        icon: post.icon,
        color: post.color,
        iconColor: post.iconColor,
        ringColor: post.ringColor,
    };
}
export function loadFriendGameActivity(gameIds, publicPosts) {
    if (!scope || !db || !fs || !gameIds.length || !socialState?.following || !socialState.followers) {
        return Promise.resolve([]);
    }
    const viewer = scope;
    const isCurrentFriend = (uid) => scope === viewer &&
        socialState.following.has(uid) && socialState.followers.has(uid);
    const friends = [...socialState.following].filter(uid => uid !== viewer && isCurrentFriend(uid)).sort();
    if (!friends.length)
        return Promise.resolve([]);
    // A newer public snapshot must not inherit an in-flight request fed by older posts.
    const key = JSON.stringify([viewer, [...new Set(gameIds)].sort(), friends]);
    let cache = inFlight.get(publicPosts);
    if (!cache)
        inFlight.set(publicPosts, cache = new Map());
    const existing = cache.get(key);
    if (existing)
        return existing;
    const guards = new Map();
    const promise = friendGameActivityEvidence(friends, gameIds, publicPosts, {
        isCurrentFriend,
        readProfile: async (uid) => {
            try {
                return await loadPublicProfile(uid);
            }
            catch (error) {
                console.warn('Friend game activity profile', errorCode(error));
                return null;
            }
        },
        readAudience: async (uid) => {
            try {
                const { audience, moving, supersededPlayingIds } = await readActivityAudience(fs, db, uid, 'activity');
                if (moving || audience === 'private')
                    return null;
                if (supersededPlayingIds)
                    guards.set(uid, supersededPlayingIds);
                return audience;
            }
            catch (error) {
                if (errorCode(error) !== 'permission-denied')
                    console.warn('Friend game activity visibility', errorCode(error));
                return null;
            }
        },
        readArchive: async (uid, ids) => {
            const rows = [];
            const archive = fs.collection(activitySectionRef(fs, db, uid, 'activity'), 'posts');
            for (const group of chunks(ids, 30)) {
                if (!isCurrentFriend(uid))
                    break;
                try {
                    const snapshot = await fs.getDocsFromServer(fs.query(archive, fs.where('gameId', 'in', group)));
                    rows.push(...snapshot.docs.map(doc => ({ ...doc.data(), postId: doc.id })));
                }
                catch (error) {
                    if (errorCode(error) !== 'permission-denied')
                        console.warn('Friend game activity unavailable', errorCode(error));
                }
            }
            return rows;
        },
    }).then(({ posts, profiles }) => posts.filter(post => isCurrentFriend(post.authorId) && keepSharedCurrentStatus(post, undefined, guards.get(post.authorId))).map(post => {
        const profile = profiles.get(post.authorId) || profileSnapshot(post);
        return {
            uid: post.authorId,
            name: profile.displayName || post.displayName || 'Player',
            status: post.status,
            ...(Number.isFinite(post.time) && post.time > 0 ? { time: post.time } : {}),
            avatar: pp651Avatar(profile),
        };
    }));
    cache.set(key, promise);
    const clear = () => {
        if (cache.get(key) === promise)
            cache.delete(key);
    };
    // Deduplicate concurrent work only. Always recheck current audiences on a later page visit.
    void promise.then(clear, clear);
    if (cache.size > 60)
        cache.delete(cache.keys().next().value);
    return promise;
}

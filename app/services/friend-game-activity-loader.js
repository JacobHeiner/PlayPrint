import { selectFriendGameActivity } from '../domain/friend-game-activity.js';
export const friendGameRequestBatch = 12;
/** Keeps each friend's requests independent; the same audience is checked before selecting either source. */
export async function friendGameActivityEvidence(friends, gameIds, publicPosts, source) {
    const friendSet = new Set(friends);
    const ids = new Set(gameIds);
    const byAuthor = new Map();
    for (const post of publicPosts) {
        if (post.type !== 'status' || !post.authorId || !friendSet.has(post.authorId) || !ids.has(post.gameId))
            continue;
        const own = byAuthor.get(post.authorId);
        if (own)
            own.push(post);
        else
            byAuthor.set(post.authorId, [post]);
    }
    const profiles = new Map();
    const verifiedPosts = [];
    for (let i = 0; i < friends.length; i += friendGameRequestBatch) {
        await Promise.all(friends.slice(i, i + friendGameRequestBatch).map(async (uid) => {
            if (!source.isCurrentFriend(uid))
                return;
            const publicRows = byAuthor.get(uid);
            const profileWork = source.readProfile(uid).catch(() => null);
            // We already know that this author has a candidate; don't wait on profile/avatar metadata to verify it.
            const audienceWork = publicRows && source.readAudience(uid).catch(() => null);
            const profile = await profileWork;
            if (!source.isCurrentFriend(uid) || profile?.visibility?.activity === 'private')
                return;
            if (profile)
                profiles.set(uid, profile);
            if (!publicRows && profile?.visibility?.activity !== 'friends')
                return;
            const audience = await (audienceWork || source.readAudience(uid).catch(() => null));
            if (!source.isCurrentFriend(uid))
                return;
            if (audience === 'public' && publicRows)
                verifiedPosts.push(...publicRows);
            else if (audience === 'friends') {
                const permitted = await source.readArchive(uid, [...ids]).catch(() => []);
                if (source.isCurrentFriend(uid))
                    verifiedPosts.push(...permitted.filter(post => post.authorId === uid));
            }
        }));
    }
    const stillFriends = new Set(friends.filter(source.isCurrentFriend));
    return { posts: selectFriendGameActivity(verifiedPosts, stillFriends, ids), profiles };
}

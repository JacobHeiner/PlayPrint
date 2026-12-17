import { readActivityAudience, readProtectedActivity } from './activity-visibility.js';
import { scope } from './auth.js';
import { canonical, catalog, gameFor, gameKey } from './catalog.js';
import { publicFeed } from './community-feed.js';
import { errorCode } from './firebase-types.js';
import { db, fs, socialState } from './profiles.js';
import { activityPost } from './review-feeds.js';
import { recordAchievementActivity } from './achievement-store.js';
import { reviewGameIds } from '../domain/game-reviews.js';
import { score } from '../domain/scoring.js';
import { friendReviewComparisonSignal } from '../domain/social-achievements.js';
import { reviewLibrary } from '../state/review-library.js';
/** Compare a newly established mutual friend against already retained, permitted review records. */
async function evaluate(friendId, retroactive = false) {
    const uid = scope;
    if (!uid || uid === friendId || !db || !fs || !publicFeed ||
        !socialState.following.has(friendId) || !socialState.followers.has(friendId) || !reviewLibrary.library.length)
        return;
    try {
        const visibility = await readActivityAudience(fs, db, friendId, 'reviews');
        if (visibility.moving || visibility.audience === 'private')
            return;
        const remote = visibility.audience === 'public'
            ? (await fs.getDocsFromServer(fs.query(publicFeed, fs.where('authorId', '==', friendId), fs.where('type', '==', 'review'), fs.orderBy('time', 'desc')))).docs.map(activityPost)
            : await readProtectedActivity(fs, db, friendId, 'reviews');
        const current = await readActivityAudience(fs, db, friendId, 'reviews');
        if (scope !== uid || current.moving || current.audience !== visibility.audience ||
            !socialState.following.has(friendId) || !socialState.followers.has(friendId))
            return;
        const friendReviews = remote.filter(post => post.type === 'review' && post.authorId === friendId && Number.isFinite(post.score));
        const reviewsByGame = new Map();
        for (const post of friendReviews) {
            const bucket = reviewsByGame.get(post.gameId) ?? [];
            bucket.push(post);
            reviewsByGame.set(post.gameId, bucket);
        }
        for (const review of reviewLibrary.library) {
            if (scope !== uid)
                return;
            const ownScore = score(review);
            if (ownScore === null)
                continue;
            const gameId = gameKey(review);
            const game = gameFor(gameId) || { id: gameId, name: review.name };
            const aliases = new Set(reviewGameIds(game, catalog, canonical));
            for (const key of aliases)
                for (const friendReview of reviewsByGame.get(key) ?? []) {
                    const signal = friendReviewComparisonSignal(uid, friendId, gameId, review.id, ownScore, friendReview.score, true, Math.max(review.saved, friendReview.time), retroactive);
                    if (signal && scope === uid)
                        await recordAchievementActivity(signal);
                }
        }
    }
    catch (error) {
        console.warn('Friend review achievement evaluation', errorCode(error) || 'unavailable');
    }
}
// Let Home paint before doing optional historical comparisons and avoid
// starting a burst of one historical query per friend on account startup.
let owner;
const pending = new Map();
let scheduled = false;
let running = false;
function schedule() {
    if (scheduled || running || !pending.size)
        return;
    scheduled = true;
    window.setTimeout(() => {
        scheduled = false;
        if (owner !== scope) {
            pending.clear();
            return;
        }
        if (document.visibilityState !== 'visible' || !navigator.onLine)
            return;
        if (!document.documentElement.classList.contains('pp650ready')) {
            schedule();
            return;
        }
        const next = pending.entries().next().value;
        if (!next)
            return;
        pending.delete(next[0]);
        running = true;
        void evaluate(...next).finally(() => { running = false; schedule(); });
    }, 1500);
}
document.addEventListener('visibilitychange', schedule);
window.addEventListener('online', schedule);
export function queueFriendReviewComparison(friend, retroactive) {
    if (!scope)
        return;
    if (owner !== scope) {
        owner = scope;
        pending.clear();
    }
    pending.set(friend, (pending.get(friend) ?? true) && retroactive);
    schedule();
}

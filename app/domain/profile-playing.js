import { isRolloutStatusPost } from '../services/activity-sync.js';
const states = {
    'Currently Playing': 'Playing', 'Recently Completed': 'Completed',
    'Started playing': 'Playing', 'Resumed playing': 'Playing', 'Started playing again': 'Playing',
    'Started replaying': 'Playing', 'Paused playing': 'Paused', Completed: 'Completed', Dropped: 'Dropped',
};
export function profilePlayStatus(post) {
    return post.status ? states[post.status] || post.status : states[post.action || ''] || '';
}
export function canShowProfilePlaying(audience, mutual, moving = false) {
    return !moving && (audience === 'public' || (audience === 'friends' && mutual));
}
export function latestPlaying(posts, include = () => true) {
    const seen = new Set();
    return [...posts].sort((a, b) => b.time - a.time || (b.postId || b.id || '').localeCompare(a.postId || a.id || ''))
        .filter(post => {
        if (!post.gameId || !Number.isFinite(post.time) || seen.has(post.gameId))
            return false;
        seen.add(post.gameId);
        return profilePlayStatus(post) === 'Playing' && include(post);
    });
}
export function sharedProfilePlaying(posts, authorId, canView) {
    if (!canView)
        return [];
    // An older eligible play event must not override a newer paused or completed event.
    return latestPlaying(posts.filter(post => post.type === 'status' && post.authorId === authorId), isRolloutStatusPost);
}

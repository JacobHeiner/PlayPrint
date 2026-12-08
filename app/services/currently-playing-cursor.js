import { sharedActivityWithoutHours } from './activity-sync.js';
import { activitySectionRef, readActivityAudience } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
export const profileStatusPageSize = 24;
export async function loadProfileStatusPage(fs, db, publicFeed, author, canView, previous, signal) {
    async function settings() {
        signal?.throwIfAborted();
        const current = await readActivityAudience(fs, db, author, 'activity');
        signal?.throwIfAborted();
        if (current.moving || current.audience === 'private' || !canView(current.audience))
            return null;
        return { audience: current.audience, primaryGame: current.primaryGame, supersededPlayingIds: current.supersededPlayingIds };
    }
    try {
        const initial = await settings();
        if (!initial)
            return null;
        const allowed = initial.audience;
        const append = previous?.audience === allowed;
        const startAfter = append && previous.after ? [fs.startAfter(previous.after)] : [];
        const ordered = [fs.orderBy('time', 'desc'), ...startAfter, fs.limit(profileStatusPageSize)];
        const source = allowed === 'friends' ? fs.collection(activitySectionRef(fs, db, author, 'activity'), 'posts') : publicFeed;
        const query = allowed === 'friends' ? fs.query(source, ...ordered) :
            fs.query(source, fs.where('authorId', '==', author), fs.where('type', '==', 'status'), ...ordered);
        const snapshot = await fs.getDocsFromServer(query);
        signal?.throwIfAborted();
        const rows = new Map((append ? previous.rows : []).map(row => [row.postId, row]));
        for (const doc of snapshot.docs) {
            const post = { ...sharedActivityWithoutHours(doc.data()), postId: doc.id };
            if (post.authorId === author && post.type === 'status')
                rows.set(doc.id, post);
        }
        // Revalidate before paint; public copies can linger during a visibility move.
        const current = await settings();
        if (current?.audience !== allowed || !canView(allowed))
            return null;
        return { audience: allowed, rows: [...rows.values()], primaryGame: current.primaryGame, supersededPlayingIds: current.supersededPlayingIds, after: snapshot.docs.at(-1), more: snapshot.size === profileStatusPageSize };
    }
    catch (error) {
        if (errorCode(error) === 'permission-denied')
            return null;
        throw error;
    }
}

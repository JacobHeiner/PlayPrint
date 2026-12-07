import { activitySectionRef, readActivityAudience } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
export const profileStatusPageSize = 24;
export async function loadProfileStatusPage(fs, db, publicFeed, author, canView, previous) {
    async function audience() {
        const current = await readActivityAudience(fs, db, author, 'activity');
        if (current.moving || current.audience === 'private' || !canView(current.audience))
            return null;
        return current.audience;
    }
    try {
        const allowed = await audience();
        if (!allowed)
            return null;
        const append = previous?.audience === allowed;
        const startAfter = append && previous.after ? [fs.startAfter(previous.after)] : [];
        const ordered = [fs.orderBy('time', 'desc'), ...startAfter, fs.limit(profileStatusPageSize)];
        const query = allowed === 'friends'
            ? fs.query(fs.collection(activitySectionRef(fs, db, author, 'activity'), 'posts'), ...ordered)
            : fs.query(publicFeed, fs.where('authorId', '==', author), fs.where('type', '==', 'status'), ...ordered);
        const snapshot = await fs.getDocsFromServer(query);
        // Revalidate before paint; public copies can linger during a visibility move.
        if (await audience() !== allowed || !canView(allowed))
            return null;
        const rows = new Map((append ? previous.rows : []).map(row => [row.postId, row]));
        for (const doc of snapshot.docs) {
            const post = { ...doc.data(), postId: doc.id };
            if (post.authorId === author && post.type === 'status')
                rows.set(doc.id, post);
        }
        return { audience: allowed, rows: [...rows.values()], after: snapshot.docs.at(-1), more: snapshot.size === profileStatusPageSize };
    }
    catch (error) {
        if (errorCode(error) === 'permission-denied')
            return null;
        throw error;
    }
}

import { newest } from '../domain/feed-order.js';
import { sharedActivityWithoutHours } from './activity-sync.js';
import { activitySectionRef, readActivityAudience } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
export const reviewLibraryPageSize = 20;
/** This is only invoked when entering a continuation, never by Cover Flow scrubbing. */
export async function loadProfileReviewPage(fs, db, publicFeed, author, canView, previous, signal, pageSize = reviewLibraryPageSize) {
    const size = Math.max(1, Math.min(reviewLibraryPageSize, pageSize));
    const audience = async () => {
        signal?.throwIfAborted();
        const current = await readActivityAudience(fs, db, author, 'reviews');
        signal?.throwIfAborted();
        return current.moving || current.audience === 'private' || !canView(current.audience) ? null : current.audience;
    };
    try {
        const allowed = await audience();
        if (!allowed)
            return null;
        const retained = previous?.audience === allowed ? previous : undefined;
        const ordered = [
            fs.orderBy('time', 'desc'),
            ...(retained?.after ? [fs.startAfter(retained.after)] : []),
            fs.limit(size),
        ];
        const source = allowed === 'friends'
            ? fs.collection(activitySectionRef(fs, db, author, 'reviews'), 'posts') : publicFeed;
        const query = allowed === 'friends' ? fs.query(source, ...ordered)
            : fs.query(source, fs.where('authorId', '==', author), fs.where('type', '==', 'review'), ...ordered);
        const snapshot = await fs.getDocsFromServer(query);
        if (await audience() !== allowed)
            return null;
        const rows = new Map((retained?.rows ?? []).map(row => [row.postId, row]));
        for (const doc of snapshot.docs) {
            const post = { ...sharedActivityWithoutHours(doc.data()), postId: doc.id };
            if (post.authorId === author && post.type === 'review')
                rows.set(doc.id, post);
        }
        return {
            audience: allowed,
            rows: [...rows.values()].sort(newest),
            after: snapshot.docs.at(-1) ?? retained?.after,
            more: snapshot.size === size,
        };
    }
    catch (error) {
        if (errorCode(error) === 'permission-denied')
            return null;
        throw error;
    }
}
/** A feed deck only promises continuation when the same five authorized rows are the
 * latest five in the canonical library. Refuse ambiguous or stale matches instead of
 * skipping reviews across a publication, deletion or visibility change. */
export function continuationReview(page, deckIds) {
    if (!page || deckIds.length < 2 || deckIds.length > 5 || new Set(deckIds).size !== deckIds.length)
        return undefined;
    if (deckIds.some((id, index) => page.rows[index]?.postId !== id))
        return undefined;
    return page.rows[deckIds.length]?.postId ? page.rows[deckIds.length] : undefined;
}

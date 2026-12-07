export const reviewsKey = 'playprint.reviews.v1';
export const eventsKey = 'playprint.activity.v1';
export const deletedKey = 'playprint.deletedReviewIds';
export const deletedStatusKey = 'playprint.deletedStatusIds';
export const receiptKey = 'playprint.activityReceipts.v1';
export const sharedStatusIdPrefix = 'status:shared-v1:';
export const statusPostId = (event) => event.id || `status:${event.gameId}:${event.time}`;
export function isRolloutStatusPost(post) {
    if (post.type !== 'status' || !post.authorId || !post.postId)
        return false;
    const prefix = encodeURIComponent(post.authorId + ':' + sharedStatusIdPrefix);
    return post.postId.startsWith(prefix) && post.postId.length > prefix.length;
}
export function invalidateActivityReceipts(receipts, key, before, after) {
    if ((key !== reviewsKey && key !== eventsKey) || before === after)
        return false;
    const prefix = key === reviewsKey ? 'review:' : '';
    const collect = (raw) => new Map(JSON.parse(raw ?? '[]').map(row => [row?.id || '', row]));
    let changed = false;
    try {
        const old = collect(before);
        const next = collect(after);
        const legacyEventsChanged = key === eventsKey && (old.has('') || next.has(''));
        for (const [id, row] of next) {
            if (samePost(old.get(id), row))
                continue;
            changed = deleteReceipt(prefix + id) || changed;
        }
        if (legacyEventsChanged) {
            for (const id of Object.keys(receipts)) {
                if (id.startsWith('status:'))
                    changed = deleteReceipt(id) || changed;
            }
        }
        for (const id of old.keys()) {
            if (!next.has(id))
                changed = deleteReceipt(prefix + id) || changed;
        }
    }
    catch {
        for (const id of Object.keys(receipts)) {
            if (id.startsWith('review:') === (key === reviewsKey))
                changed = deleteReceipt(id) || changed;
        }
    }
    return changed;
    function deleteReceipt(id) {
        if (!Object.hasOwn(receipts, id))
            return false;
        delete receipts[id];
        return true;
    }
}
function samePost(a, b) {
    if (a === b)
        return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
        return false;
    const entries = Object.entries(a);
    return entries.length === Object.keys(b).length &&
        entries.every(([key, value]) => Object.hasOwn(b, key) && samePost(value, b[key]));
}
export async function applyActivityChange(transaction, change) {
    const current = await transaction.get(change.source);
    if ((current.data()?.value ?? null) !== change.expectedSource)
        return false;
    if (change.tombstones && (change.reviewId || change.statusId)) {
        const tombstones = await transaction.get(change.tombstones);
        const ids = JSON.parse(tombstones.data()?.value ?? '[]');
        if (ids.includes((change.reviewId || change.statusId)) !== !!change.deleteStatusCopies)
            return false;
    }
    const visibility = change.visibility;
    const settings = visibility ? (await transaction.get(visibility.settings)).data() : undefined;
    if (settings?.content?.moving)
        return false;
    if (change.deleteStatusCopies) {
        if (!change.statusId || !change.tombstones || !change.statusEventsSource)
            return false;
        const savedEvents = await transaction.get(change.statusEventsSource);
        const events = JSON.parse(savedEvents.data()?.value ?? '[]');
        const identifier = change.statusEventId ?? statusPostId;
        const retained = events.filter(event => !event || identifier(event) !== change.statusId);
        // Handle either audience, including an already-moved post. Read all candidates before writing.
        const refs = visibility ? [change.post, visibility.archive] : [change.post];
        const existing = await Promise.all(refs.map(ref => transaction.get(ref)));
        // Remove only this exact source row in the same transaction. A stale publisher
        // cannot restore it after deletion, and concurrent unrelated edits survive.
        if (retained.length !== events.length)
            transaction.set(change.statusEventsSource, {
                ...savedEvents.data(), value: JSON.stringify(retained),
                ...(change.statusEventsTimestamp === undefined ? {} : { updatedAt: change.statusEventsTimestamp }),
            });
        for (const [index, ref] of refs.entries()) {
            if (existing[index].exists() && existing[index].data()?.type === 'status')
                transaction.delete(ref);
        }
        return true;
    }
    const archived = visibility && settings?.audience && settings.audience !== 'public';
    const target = archived ? visibility.archive : change.post;
    const existing = await transaction.get(target);
    if (!change.payload) {
        if (existing.exists())
            transaction.delete(target);
    }
    else if (!existing.exists() || !samePost(existing.data(), change.payload)) {
        if (archived && !existing.exists()) {
            transaction.set(visibility.marker, {
                authorId: change.payload.authorId,
                section: change.payload.type === 'review' ? 'reviews' : 'activity',
            });
        }
        transaction.set(target, change.payload);
    }
    return true;
}

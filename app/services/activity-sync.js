import { isPostedHoursTenths, statusOffersPlayedHours, validHoursTimestamp } from '../domain/playtime.js';
import { isPlayingRegularlyStatus, isPlayingStatus } from '../domain/currently-playing.js';
import { clearPrimaryForDeletedEvent } from './primary-game-state.js';
export const reviewsKey = 'playprint.reviews.v1';
export const eventsKey = 'playprint.activity.v1';
export const deletedKey = 'playprint.deletedReviewIds';
export const deletedStatusKey = 'playprint.deletedStatusIds';
export const localPlayingGuardKey = 'playprint.localPlayingGuards.v1';
export const receiptKey = 'playprint.activityReceipts.v1';
const deletionAwareStatusPrefix = 'status:v7-delete-aware:';
export const activityStatusId = (entry) => entry.id || 'status:' + entry.gameId + ':' + entry.time;
export const savedActivityStatusId = (entry, gameIdFor) => activityStatusId({ ...entry, gameId: entry.gameId || (!entry.id && typeof entry.name === 'string' ? gameIdFor(entry) : '') });
export function omitDeletedActivityStatuses(raw, ids, identify) {
    if (!ids.size || raw === null)
        return raw;
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows))
        throw new Error('Invalid saved play activity');
    const remaining = rows.filter((row) => !row || typeof row !== 'object' || !ids.has(identify(row)));
    return remaining.length === rows.length ? raw : JSON.stringify(remaining);
}
export function isDeletionAwareStatusId(id) {
    return typeof id === 'string' && id.startsWith(deletionAwareStatusPrefix) && id.length > deletionAwareStatusPrefix.length;
}
/** An audience-scoped list of existing history IDs, not the deleted activity. */
export function readSupersededPlayingIds(value) {
    return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string' && id.length <= 120 && isDeletionAwareStatusId(id)) : []);
}
const exactGame = id => id;
export function statusDeletionGuards(rows, deleted, identify, canonical, publishedBoundaries = []) {
    const latestRemoved = new Map();
    for (const row of [...rows.filter(row => deleted.has(identify(row))), ...publishedBoundaries]) {
        if (!row.gameId || !Number.isFinite(row.time))
            continue;
        const key = canonical(row.gameId, row.name);
        latestRemoved.set(key, Math.max(latestRemoved.get(key) ?? -Infinity, row.time));
    }
    return rows.filter(row => row.gameId && !deleted.has(identify(row)) && (isPlayingStatus(row) || isPlayingRegularlyStatus(row)) &&
        isDeletionAwareStatusId(row.id) && row.id.length <= 120 &&
        row.time <= (latestRemoved.get(canonical(row.gameId, row.name)) ?? -Infinity)).map(row => row.id);
}
export function syncedPlayingGuards(raw, value, ids, identify, canonical = exactGame, publishedBoundaries = []) {
    const rows = JSON.parse(value ?? '[]').filter(row => row && typeof row.gameId === 'string' && Number.isFinite(row.time));
    const before = readSupersededPlayingIds(raw);
    const stillInHistory = new Set(rows.filter(row => row.id && !ids.has(row.id)).map(row => row.id));
    const after = new Set([...before].filter(id => stillInHistory.has(id)));
    for (const id of statusDeletionGuards(rows, ids, identify, canonical, publishedBoundaries))
        after.add(id);
    return before.size !== after.size || [...after].some(id => !before.has(id)) ? [...after].sort() : undefined;
}
export function createDeletionAwareStatusId() {
    return deletionAwareStatusPrefix +
        (globalThis.crypto?.randomUUID?.() || Date.now() + ':' + Math.random().toString(36).slice(2));
}
// An app-level cutover in the document ID, not a timestamp or authorization check.
// Existing published status IDs are unchanged, including any undetectable old orphans.
export function isDeletionAwareStatusPost(post) {
    if (post.type !== 'status' || !post.postId || !post.authorId)
        return false;
    const start = encodeURIComponent(post.authorId + ':' + deletionAwareStatusPrefix);
    return post.postId.startsWith(start) && post.postId.length > start.length;
}
/** A status note follows its Play Activity audience. The flag is only a Home placement choice. */
export function statusTextProjection(source, sharingCapability, deletionAware) {
    const consent = source.feedShared;
    return {
        note: source.note || '',
        ...(deletionAware && sharingCapability && typeof consent === 'boolean' ? { feedShared: consent } : {}),
    };
}
/** The owner-only Journal/activity data remains intact. This helper is for
 * documents being published, rendered from a shared archive, or moved between
 * publication audiences. Never carry private hours across that boundary. */
export function sharedActivityWithoutHours(data) {
    const row = { ...data };
    delete row.reportedHours;
    delete row.reportedHoursAt;
    delete row.completionHours;
    delete row.statusHours;
    delete row.postedReviewHoursTenths;
    delete row.postedReviewHoursAt;
    delete row.postedCompletionHoursTenths;
    delete row.postedStatusHoursTenths;
    delete row.postedStatusHoursAt;
    if (row.type !== 'review' || !validHoursTimestamp(row.reviewHoursUpdatedAt) ||
        !(row.reviewHoursTenths === null || isPostedHoursTenths(row.reviewHoursTenths))) {
        delete row.reviewHoursTenths;
        delete row.reviewHoursUpdatedAt;
    }
    if (row.type !== 'status' || !statusOffersPlayedHours(row.action) || !validHoursTimestamp(row.statusHoursUpdatedAt) ||
        !(row.statusHoursTenths === null || isPostedHoursTenths(row.statusHoursTenths))) {
        delete row.statusHoursTenths;
        delete row.statusHoursUpdatedAt;
    }
    return row;
}
function containsId(raw, id) {
    if (typeof raw !== 'string')
        return false;
    const values = JSON.parse(raw);
    if (!Array.isArray(values))
        throw new Error('Invalid activity deletions');
    return values.includes(id);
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
    if (change.tombstones && change.reviewId) {
        const tombstones = await transaction.get(change.tombstones);
        const ids = JSON.parse(tombstones.data()?.value ?? '[]');
        if (ids.includes(change.reviewId))
            return false;
    }
    if (change.statusGuard) {
        const { tombstones, id } = change.statusGuard;
        if (containsId((await transaction.get(tombstones)).data()?.value, id))
            return false;
    }
    const visibility = change.visibility;
    const settings = visibility ? (await transaction.get(visibility.settings)).data() : undefined;
    if (settings?.content?.moving)
        return false;
    const archived = visibility && settings?.audience && settings.audience !== 'public';
    const target = archived ? visibility.archive : change.post;
    const existing = await transaction.get(target);
    const saved = existing.data();
    let payload = change.payload?.type === 'status' && typeof change.payload.feedShared !== 'boolean' &&
        saved?.type === 'status' && saved.authorId === change.payload.authorId && typeof saved.feedShared === 'boolean'
        ? { ...change.payload, feedShared: saved.feedShared } : change.payload;
    // Omission from an older private copy is not an explicit platform clear.
    if (payload && saved && saved.authorId === payload.authorId && saved.type === payload.type &&
        !Object.hasOwn(payload, 'platform') && (typeof saved.platform === 'string' || saved.platform === null))
        payload = { ...payload, platform: saved.platform };
    if (payload && saved && saved.authorId === payload.authorId && saved.type === payload.type) {
        const keys = payload.type === 'review' ? ['reviewHoursTenths', 'reviewHoursUpdatedAt'] :
            payload.type === 'status' && statusOffersPlayedHours(payload.action) && statusOffersPlayedHours(saved.action) ?
                ['statusHoursTenths', 'statusHoursUpdatedAt'] : null;
        if (keys && !Object.hasOwn(payload, keys[0])) {
            const [key, time] = keys;
            const value = saved[key], at = saved[time];
            if ((isPostedHoursTenths(value) || value === null) && validHoursTimestamp(at))
                payload = { ...payload, [key]: value, [time]: at };
        }
    }
    if (payload)
        payload = sharedActivityWithoutHours(payload);
    if (!payload) {
        if (existing.exists())
            transaction.delete(target);
    }
    else if (!existing.exists() || !samePost(saved, payload)) {
        if (archived && !existing.exists()) {
            transaction.set(visibility.marker, {
                authorId: payload.authorId,
                section: payload.type === 'review' ? 'reviews' : 'activity',
            });
        }
        transaction.set(target, payload);
    }
    return true;
}
export async function removePublishedStatus(transaction, request) {
    const intent = await transaction.get(request.intent);
    if (!containsId(intent.data()?.value, request.id))
        return false;
    const settings = request.protected ? (await transaction.get(request.protected.settings)).data() : undefined;
    if (settings?.content?.moving)
        return false;
    const events = await transaction.get(request.events);
    const value = events.data()?.value ?? null;
    const remaining = omitDeletedActivityStatuses(value, new Set([request.id]), request.identify);
    const refs = request.protected ? [request.publicCopy, request.protected.copy] : [request.publicCopy];
    const copies = await Promise.all(refs.map(ref => transaction.get(ref)));
    if (request.protected) {
        const boundaries = copies.map(copy => copy.data()).filter((copy) => copy?.authorId === request.authorId && copy.type === 'status' &&
            typeof copy.gameId === 'string' && Number.isFinite(copy.time)).map(copy => ({ gameId: copy.gameId, name: copy.name, time: copy.time }));
        const guards = syncedPlayingGuards(settings?.content?.supersededPlayingIds, value, new Set([request.id]), request.identify, request.canonical, boundaries);
        clearPrimaryForDeletedEvent(transaction, request.protected.settings, settings, request.id, guards);
    }
    // Delete the exact source entry alongside its copies so stale clients cannot publish it again.
    if (remaining !== value)
        transaction.set(request.events, {
            ...events.data(), value: remaining, updatedAt: request.timestamp(),
        });
    for (const [i, ref] of refs.entries()) {
        const copy = copies[i].data();
        if (copy?.type === 'status' && copy.authorId === request.authorId)
            transaction.delete(ref);
    }
    return true;
}

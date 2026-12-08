import { rememberNotifications } from '../domain/notifications.js';
const prefix = 'playprint.account.playprint-4fae8.';
const keyFor = (uid) => `${prefix}${uid}.playprint.notifications.v1`;
const keySuffix = '.playprint.notifications.v1';
const maxPreviewReceipts = 1000;
const subscribers = new Set();
const memory = new Map();
function isReceivedRow(row) {
    return row && typeof row.id === 'string' && typeof row.from === 'string' &&
        typeof row.postId === 'string' && Number.isFinite(row.time) &&
        (row.kind === 'reaction' || row.kind === 'comment');
}
export function localNotifications(uid) {
    if (!uid)
        return { received: [], dismissed: [] };
    if (memory.has(uid))
        return memory.get(uid);
    try {
        const value = JSON.parse(localStorage.getItem(keyFor(uid)) || 'null');
        return {
            received: Array.isArray(value?.received) ? value.received.filter(isReceivedRow) : [],
            dismissed: Array.isArray(value?.dismissed) ? value.dismissed.filter(id => typeof id === 'string') : [],
            previewSince: typeof value?.previewSince === 'number' && Number.isFinite(value.previewSince) ? value.previewSince : undefined,
            previewed: Array.isArray(value?.previewed) ? value.previewed.filter(row => row && typeof row.id === 'string' && Number.isFinite(row.time)).slice(0, maxPreviewReceipts) : undefined,
            legacyBefore: typeof value?.legacyBefore === 'number' && Number.isFinite(value.legacyBefore) ? value.legacyBefore : undefined,
        };
    }
    catch {
        return { received: [], dismissed: [] };
    }
}
function save(uid, value) {
    try {
        localStorage.setItem(keyFor(uid), JSON.stringify(value));
        memory.delete(uid);
    }
    catch {
        memory.set(uid, value);
    }
}
export function saveReceivedNotifications(uid, batch) {
    if (!uid || !batch.length)
        return;
    const local = localNotifications(uid);
    const { added, records } = rememberNotifications(local.received, batch.filter(isReceivedRow));
    if (!added.length)
        return;
    const retained = new Set(records.map(row => row.id));
    // Older received events cannot enter the retained list again while they are behind its cutoff.
    save(uid, { ...local, received: records, dismissed: local.dismissed.filter(id => !(id.startsWith('review-event:') || id.startsWith('status-event:')) || retained.has(id)) });
    const dismissed = new Set(local.dismissed);
    const visible = added.filter(row => !dismissed.has(row.id));
    for (const fn of subscribers) {
        try {
            fn(uid, visible);
        }
        catch { /* Rendering must not interrupt the existing evidence drain. */ }
    }
}
/** A preview is separate from the read and dismissal state. */
export function claimNotificationPreview(uid, rows) {
    if (!uid || !rows.length)
        return new Set();
    const local = localNotifications(uid);
    const since = local.previewSince ?? 0;
    const persisted = local.previewed ?? [];
    const known = new Set(persisted.map(row => row.id));
    const novel = new Map(rows.filter(row => row.id && row.time >= since && !known.has(row.id))
        .map(({ id, time }) => [id, { id, time }]));
    if (novel.size) {
        const receipts = [...persisted, ...novel.values()].sort((a, b) => b.time - a.time);
        const evicted = receipts[maxPreviewReceipts];
        // Keep the receipt window bounded without allowing older observations to replay.
        const previewSince = evicted ? Math.max(since, evicted.time + 1) : since;
        save(uid, { ...local, previewSince,
            previewed: receipts.slice(0, maxPreviewReceipts).filter(row => row.time >= previewSince) });
    }
    return new Set(novel.keys());
}
export function notificationPreviewCutoff(uid, observedAt) {
    const local = localNotifications(uid);
    if (local.previewSince !== undefined)
        return local.previewSince;
    // First observation seeds existing history without a popup; subsequent sessions retain this boundary.
    save(uid, { ...local, previewSince: observedAt });
    return observedAt;
}
export function notificationLegacyCutoff(uid, startedAt) {
    const local = localNotifications(uid);
    if (local.legacyBefore !== undefined)
        return local.legacyBefore;
    save(uid, { ...local, legacyBefore: startedAt });
    return startedAt;
}
export function dismissNotifications(uid, ids) {
    if (!uid || !ids.length)
        return;
    const local = localNotifications(uid);
    save(uid, { ...local, dismissed: [...new Set([...local.dismissed, ...ids])] });
}
export function subscribeNotifications(fn) {
    subscribers.add(fn);
    window.addEventListener('storage', event => {
        const key = event.key;
        if (key?.startsWith(prefix) && key.endsWith(keySuffix)) {
            fn(key.slice(prefix.length, -keySuffix.length), []);
        }
    });
}

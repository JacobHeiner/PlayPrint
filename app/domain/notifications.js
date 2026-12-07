const maxReceived = 200;
export function collectNotifications(follows, received, dismissed) {
    const rows = new Map();
    for (const row of [...follows, ...received]) {
        if (!dismissed.has(row.id))
            rows.set(row.id, row);
    }
    return [...rows.values()].sort((a, b) => b.time - a.time);
}
export function isUnreadNotification(row, seen) {
    return !seen.has(row.id) && (!row.legacySeenId || !seen.has(row.legacySeenId));
}
export function rememberNotifications(received, batch) {
    const ids = new Set(received.map(row => row.id));
    const added = [];
    for (const row of batch) {
        if (!ids.has(row.id)) {
            ids.add(row.id);
            added.push(row);
        }
    }
    const records = [...received, ...added].sort((a, b) => b.time - a.time).slice(0, maxReceived);
    const retained = new Set(records.map(row => row.id));
    return { added: added.filter(row => retained.has(row.id)), records };
}
export function reviewIdForNotification(uid, postId) {
    const prefix = encodeURIComponent(uid + ':review:');
    if (!uid || !postId.startsWith(prefix))
        return null;
    try {
        return decodeURIComponent(postId.slice(prefix.length)) || null;
    }
    catch {
        return null;
    }
}
export function isNotificationSwipe(dx, dy) {
    return Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.5;
}
export function notificationPreviewCounts(rows) {
    const counts = { reaction: 0, comment: 0, follow: 0 };
    for (const row of new Map(rows.map(row => [row.id, row])).values())
        counts[row.kind]++;
    return counts;
}
export function notificationPreviewPosition(bell, size, viewport) {
    const gap = 9, margin = 8;
    const center = (bell.left + bell.right) / 2;
    const right = viewport.left + viewport.width;
    const bottom = viewport.top + viewport.height;
    const minLeft = viewport.left + margin;
    const left = Math.round(Math.max(minLeft, Math.min(center - size.width / 2, right - margin - size.width)));
    const above = bell.bottom + gap + size.height > bottom - margin &&
        bell.top - gap - size.height >= viewport.top + margin;
    const idealTop = above ? bell.top - gap - size.height : bell.bottom + gap;
    const top = Math.max(viewport.top + margin, Math.min(idealTop, bottom - margin - size.height));
    return { left, top, notch: center - left, above };
}

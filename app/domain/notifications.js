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

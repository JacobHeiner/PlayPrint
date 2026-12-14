import { priorHomeVisit } from '../domain/home-activity-window.js';
const key = (uid) => 'playprint.homeVisit.v1.' + uid;
/** A browser tab keeps the session window across reloads, route changes and backgrounding.
 * Keep only the timestamp in sessionStorage; never retain any other user's activity here. */
export function readHomeVisit(storage, uid) {
    try {
        const raw = storage.getItem(key(uid));
        if (!raw)
            return;
        const saved = JSON.parse(raw);
        if (saved?.previous === null)
            return { previous: null };
        const previous = priorHomeVisit(saved?.previous, Date.now());
        if (previous !== null)
            return { previous };
    }
    catch { /* Don't prevent the feed when storage is unavailable. */ }
}
export async function beginHomeVisit(fs, db, uid, storage, stillSignedIn) {
    const saved = readHomeVisit(storage, uid);
    if (saved || !stillSignedIn())
        return saved;
    const ref = fs.doc(db, 'apps', 'playprint', 'users', uid, 'preferences', 'homeVisitV1');
    // One owner-only transaction per new visit. Read the preceding server timestamp
    // before advancing it, including if another device opens the account concurrently.
    const visit = await fs.runTransaction(db, async (tx) => {
        const last = (await tx.get(ref)).data()?.lastVisit;
        if (!stillSignedIn())
            throw new Error('Account changed');
        const previous = priorHomeVisit(typeof last?.toMillis === 'function' ? last.toMillis() : null, Date.now());
        tx.set(ref, { lastVisit: fs.serverTimestamp() });
        return { previous };
    });
    if (!stillSignedIn())
        return;
    try {
        storage.setItem(key(uid), JSON.stringify(visit));
    }
    catch { /* In-memory session still works. */ }
    return visit;
}

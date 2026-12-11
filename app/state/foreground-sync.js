// Only folds the browser's duplicate foreground events. Local writes and
// explicit visibility changes do not go through this gate.
export function createForegroundSyncGate(windowMs = 750) {
    let previous;
    return (uid, time, reconnect = false) => {
        if (!reconnect && previous?.uid === uid && time >= previous.time && time - previous.time < windowMs)
            return false;
        previous = { uid, time };
        return true;
    };
}

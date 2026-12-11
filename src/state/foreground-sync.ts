// Only folds the browser's duplicate foreground events. Local writes and
// explicit visibility changes do not go through this gate.
export function createForegroundSyncGate(windowMs = 750) {
  let previous: { uid: string; time: number } | undefined;
  return (uid: string, time: number, reconnect = false): boolean => {
    if (!reconnect && previous?.uid === uid && time >= previous.time && time - previous.time < windowMs)
      return false;
    previous = { uid, time };
    return true;
  };
}

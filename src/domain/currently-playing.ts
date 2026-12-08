export type PlayingRecord = { gameId: string; name?: string; time: number; status?: string; action?: string };

const playingActions = new Set([
  'currently playing', 'still playing', 'started playing', 'resumed playing', 'started playing again', 'started replaying',
]);

function normalized(value: unknown) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';
}

/** Casing/spacing variants do not change the status; explicit non-playing wins over action copy. */
export function isPlayingStatus(event: Pick<PlayingRecord, 'status' | 'action'>) {
  const status = normalized(event.status);
  if (event.status != null && !status && typeof event.status !== 'string') return false;
  return status ? status === 'playing' || status === 'currently playing' : playingActions.has(normalized(event.action));
}

/** Recurring play is a shelf label, not active Playing, Primary, or auto-pin eligibility. */
export function isPlayingRegularlyStatus(event: Pick<PlayingRecord,'status'|'action'>) {
  if (event.status != null && typeof event.status !== 'string') return false;
  return (normalized(event.status) || normalized(event.action)) === 'playing regularly';
}

/** Choose the latest entry first so an ineligible or stopped entry cannot
 * expose older activity for the same verified game. Preserve the record IDs. */
export function latestActivityByGame<T extends PlayingRecord>(events: readonly T[],
  key: (event: T) => string = event => event.gameId) {
  const seen = new Set<string>();
  return events.filter(event => event.gameId && Number.isFinite(event.time))
    .sort((a, b) => b.time - a.time || Number(isPlayingStatus(a)) - Number(isPlayingStatus(b)))
    .filter(event => {
      const id = key(event);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
}

export function currentlyPlayingGames<T extends PlayingRecord>(events: readonly T[], eligible: (event: T) => boolean = () => true) {
  return latestActivityByGame(events).filter(event => eligible(event) && isPlayingStatus(event));
}

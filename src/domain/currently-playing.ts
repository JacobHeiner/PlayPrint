export type PlayingRecord = { gameId: string; name?: string; time: number; status?: string; action?: string };

const playingActions = new Set([
  'currently playing', 'started playing', 'resumed playing', 'started playing again', 'started replaying',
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

export function currentlyPlayingGames<T extends PlayingRecord>(events: readonly T[], eligible: (event: T) => boolean = () => true) {
  const seen = new Set<string>();
  return events.filter(event => event.gameId && Number.isFinite(event.time))
    .sort((a, b) => b.time - a.time)
    .filter(event => {
      if (seen.has(event.gameId)) return false;
      seen.add(event.gameId);
      // A newer paused or completed event clears that game's former playing state.
      if (!eligible(event)) return false;
      return isPlayingStatus(event);
    });
}

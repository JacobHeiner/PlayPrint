export type PlayingRecord = { gameId: string; name?: string; time: number; status?: string; action?: string };

const playingActions = new Set([
  'Currently Playing', 'Started playing', 'Resumed playing', 'Started playing again', 'Started replaying',
]);

export function currentlyPlayingGames<T extends PlayingRecord>(events: readonly T[], eligible: (event: T) => boolean = () => true) {
  const seen = new Set<string>();
  return events.filter(event => event.gameId && Number.isFinite(event.time))
    .sort((a, b) => b.time - a.time)
    .filter(event => {
      if (seen.has(event.gameId)) return false;
      seen.add(event.gameId);
      // A newer paused or completed event clears that game's former playing state.
      if (!eligible(event)) return false;
      return event.status
        ? event.status === 'Playing' || event.status === 'Currently Playing'
        : !!event.action && playingActions.has(event.action);
    });
}

import { isPlayingRegularlyStatus, latestActivityByGame, type PlayingRecord } from './currently-playing.js';
import { priorityPlayingGames, type PrimaryGame } from './primary-game.js';

/** This shelf is display-only. Keep pinning, Primary Game eligibility,
 * and header status priorities limited to actual Playing. */
export function profilePlayingShelfGames<T extends PlayingRecord>(
  events: readonly T[], selection: PrimaryGame | null | undefined, identify: (event: T) => string,
  eligible: (event: T) => boolean = () => true,
) {
  const latest = latestActivityByGame(events);
  const playing = priorityPlayingGames(latest, selection, identify, eligible);
  return [...playing, ...latest.filter(event => isPlayingRegularlyStatus(event) && eligible(event))];
}

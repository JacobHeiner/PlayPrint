import { isPlayingRegularlyStatus, latestActivityByGame } from './currently-playing.js';
import { priorityPlayingGames } from './primary-game.js';
/** This shelf is display-only. Keep pinning, Primary Game eligibility,
 * and header status priorities limited to actual Playing. */
export function profilePlayingShelfGames(events, selection, identify, eligible = () => true) {
    const latest = latestActivityByGame(events);
    const playing = priorityPlayingGames(latest, selection, identify, eligible);
    return [...playing, ...latest.filter(event => isPlayingRegularlyStatus(event) && eligible(event))];
}

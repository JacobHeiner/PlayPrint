import { currentlyPlayingGames, isPlayingStatus } from './currently-playing.js';
export function readPrimaryGame(value) {
    if (!value || typeof value !== 'object')
        return null;
    const { gameId, eventId } = value;
    return typeof gameId === 'string' && gameId.length > 0 && gameId.length <= 300 &&
        typeof eventId === 'string' && eventId.length > 0 && eventId.length <= 600
        ? { gameId, eventId } : null;
}
export function samePrimaryGame(a, b) {
    return a?.gameId === b?.gameId && a?.eventId === b?.eventId;
}
export function verifiedPrimaryGame(events, selection, identify) {
    if (!selection)
        return undefined;
    return currentlyPlayingGames(events.filter(event => event.gameId === selection.gameId), event => identify(event) === selection.eventId)[0];
}
export function priorityPlayingGames(events, selection, identify, eligible = () => true) {
    const playing = currentlyPlayingGames(events, eligible);
    if (!selection)
        return playing;
    const index = playing.findIndex(event => event.gameId === selection.gameId && identify(event) === selection.eventId);
    if (index > 0)
        playing.unshift(...playing.splice(index, 1));
    return playing;
}
export function priorityProfileActivity(events, selection, identify, eligible = () => true) {
    const playing = priorityPlayingGames(events, selection, identify, eligible)[0];
    if (playing)
        return playing;
    const seen = new Set();
    return events.filter(event => event.gameId && Number.isFinite(event.time))
        .sort((a, b) => b.time - a.time).find(event => {
        if (seen.has(event.gameId))
            return false;
        seen.add(event.gameId);
        return eligible(event);
    });
}
export function publishedPrimaryEventId(authorId, postId) {
    const prefix = encodeURIComponent(authorId + ':');
    if (!postId?.startsWith(prefix))
        return '';
    try {
        return decodeURIComponent(postId.slice(prefix.length));
    }
    catch {
        return '';
    }
}
/** A deliberate "Still playing" update can retain a verified selection on the same uninterrupted run. */
export function continuingPrimaryGame(events, selection, identify) {
    if (!selection)
        return undefined;
    const timeline = events.filter(row => row.gameId === selection.gameId && Number.isFinite(row.time))
        .sort((a, b) => b.time - a.time || identify(a).localeCompare(identify(b)));
    const index = timeline.findIndex(row => identify(row) === selection.eventId);
    if (index < 0 || !isPlayingStatus(timeline[index]))
        return undefined;
    return timeline.slice(0, index).every(row => isPlayingStatus(row) && row.action === 'Still playing') ? timeline[0] : undefined;
}

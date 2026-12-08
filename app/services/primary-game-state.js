import { continuingPrimaryGame, readPrimaryGame, samePrimaryGame, verifiedPrimaryGame } from '../domain/primary-game.js';
export function normalizePrimaryEvents(raw, deleted, identifyGame) {
    const events = typeof raw === 'string' ? JSON.parse(raw) : [];
    if (!Array.isArray(events))
        throw Error('Invalid saved activity');
    return events.filter(event => event &&
        (typeof event.gameId === 'string' || typeof event.name === 'string') &&
        typeof event.status === 'string' && Number.isFinite(event.time)).map(event => ({
        ...event, gameId: event.gameId || identifyGame(event),
    })).filter(event => !deleted.has(event.id || `status:${event.gameId}:${event.time}`));
}
function writeActivityState(transaction, settingsRef, settings, clearPrimary, guards) {
    if (!clearPrimary && !guards)
        return;
    const content = { ...settings?.content };
    if (clearPrimary)
        delete content.primaryGame;
    if (guards) {
        if (guards.length)
            content.supersededPlayingIds = [...guards];
        else
            delete content.supersededPlayingIds;
    }
    if (settings)
        transaction.update(settingsRef, { content });
    else
        transaction.set(settingsRef, { audience: 'public', content });
}
export function clearPrimaryForActivity(transaction, settingsRef, settings, events, deleted, identify, identifyGame, guards) {
    const marker = readPrimaryGame(settings?.content?.primaryGame);
    const stored = settings?.content?.supersededPlayingIds;
    const inactive = new Set(guards || (Array.isArray(stored) ? stored : []));
    const rows = marker && !inactive.has(marker.eventId) ? normalizePrimaryEvents(events, deleted, identifyGame) : [];
    const renewed = marker && !inactive.has(marker.eventId) ? continuingPrimaryGame(rows, marker, identify) : undefined;
    if (marker && renewed && identify(renewed) !== marker.eventId && !inactive.has(identify(renewed))) {
        const content = { ...settings?.content, primaryGame: { gameId: marker.gameId, eventId: identify(renewed) } };
        if (guards) {
            if (guards.length)
                content.supersededPlayingIds = [...guards];
            else
                delete content.supersededPlayingIds;
        }
        if (settings)
            transaction.update(settingsRef, { content });
        else
            transaction.set(settingsRef, { audience: 'public', content });
        return;
    }
    const clear = !!marker && (inactive.has(marker.eventId) || !verifiedPrimaryGame(rows, marker, identify));
    // Preserve visibility, any in-flight migration marker, and unrelated settings content.
    writeActivityState(transaction, settingsRef, settings, clear, guards);
}
export function clearPrimaryForDeletedEvent(transaction, settingsRef, settings, eventId, guards) {
    const marker = readPrimaryGame(settings?.content?.primaryGame);
    writeActivityState(transaction, settingsRef, settings, !!marker && (marker.eventId === eventId || guards?.includes(marker.eventId) === true), guards);
}
export async function changePrimaryGame(transaction, refs, requested, expected, identify, identifyGame, active = () => true) {
    const [current, eventData, deletionData] = await Promise.all([
        transaction.get(refs.settings),
        requested ? transaction.get(refs.events) : null,
        requested ? transaction.get(refs.deletions) : null,
    ]);
    const data = current.data();
    if (!active() || data?.content?.moving)
        return false;
    const latest = readPrimaryGame(data?.content?.primaryGame);
    if (!samePrimaryGame(latest, expected))
        return false;
    if (requested) {
        const raw = deletionData?.data()?.value;
        const ids = typeof raw === 'string' ? JSON.parse(raw) : [];
        if (!Array.isArray(ids) || (Array.isArray(data?.content?.supersededPlayingIds) &&
            data.content.supersededPlayingIds.includes(requested.eventId)) || !verifiedPrimaryGame(normalizePrimaryEvents(eventData?.data()?.value, new Set(ids), identifyGame), requested, identify))
            return false;
    }
    if (samePrimaryGame(requested, latest))
        return true;
    const content = { ...data?.content };
    delete content.primaryGame;
    if (requested)
        content.primaryGame = requested;
    if (current.exists())
        transaction.update(refs.settings, { content });
    else
        transaction.set(refs.settings, { audience: 'public', content });
    return true;
}

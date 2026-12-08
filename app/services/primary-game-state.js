import { readPrimaryGame, samePrimaryGame, verifiedPrimaryGame } from '../domain/primary-game.js';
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
function clearActivityPrimary(transaction, settingsRef, settings) {
    const content = { ...settings.content };
    delete content.primaryGame;
    transaction.update(settingsRef, { content });
}
export function clearPrimaryForActivity(transaction, settingsRef, settings, events, deleted, identify, identifyGame) {
    const marker = readPrimaryGame(settings?.content?.primaryGame);
    if (!settings || !marker || verifiedPrimaryGame(normalizePrimaryEvents(events, deleted, identifyGame), marker, identify))
        return;
    // Preserve visibility, any in-flight migration marker, and unrelated settings content.
    clearActivityPrimary(transaction, settingsRef, settings);
}
export function clearPrimaryForDeletedEvent(transaction, settingsRef, settings, eventId) {
    const marker = readPrimaryGame(settings?.content?.primaryGame);
    if (settings && marker?.eventId === eventId)
        clearActivityPrimary(transaction, settingsRef, settings);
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
        if (!Array.isArray(ids) || !verifiedPrimaryGame(normalizePrimaryEvents(eventData?.data()?.value, new Set(ids), identifyGame), requested, identify))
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

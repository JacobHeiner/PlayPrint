import type { DocumentData, DocumentReference, Transaction } from 'firebase/firestore';
import type { ActivityEvent } from '../domain/models.js';
import { continuingPrimaryGame, readPrimaryGame, samePrimaryGame, verifiedPrimaryGame, type PrimaryGame } from '../domain/primary-game.js';

type ActivitySettings = { content?: DocumentData };
type Identify = (entry: ActivityEvent) => string;

export function normalizePrimaryEvents(raw: unknown, deleted: ReadonlySet<string>, identifyGame: (event: ActivityEvent) => string) {
  const events: unknown = typeof raw === 'string' ? JSON.parse(raw) : [];
  if (!Array.isArray(events)) throw Error('Invalid saved activity');
  return (events as ActivityEvent[]).filter(event => event &&
    (typeof event.gameId === 'string' || typeof event.name === 'string') &&
    typeof event.status === 'string' && Number.isFinite(event.time)).map(event => ({
    ...event, gameId: event.gameId || identifyGame(event),
  })).filter(event => !deleted.has(event.id || `status:${event.gameId}:${event.time}`));
}

function writeActivityState(
  transaction: Transaction, settingsRef: DocumentReference, settings: ActivitySettings | undefined,
  clearPrimary: boolean, guards?: readonly string[],
) {
  if (!clearPrimary && !guards) return;
  const content = { ...settings?.content };
  if (clearPrimary) delete content.primaryGame;
  if (guards) {
    if (guards.length) content.supersededPlayingIds = [...guards];
    else delete content.supersededPlayingIds;
  }
  if (settings) transaction.update(settingsRef, { content });
  else transaction.set(settingsRef, { audience: 'public', content });
}

export function clearPrimaryForActivity(
  transaction: Transaction, settingsRef: DocumentReference, settings: ActivitySettings | undefined,
  events: unknown, deleted: ReadonlySet<string>, identify: Identify, identifyGame: (event: ActivityEvent) => string,
  guards?: readonly string[],
) {
  const marker = readPrimaryGame(settings?.content?.primaryGame);
  const stored = settings?.content?.supersededPlayingIds;
  const inactive = new Set(guards || (Array.isArray(stored) ? stored : []));
  const rows = marker && !inactive.has(marker.eventId) ? normalizePrimaryEvents(events, deleted, identifyGame) : [];
  const renewed = marker && !inactive.has(marker.eventId) ? continuingPrimaryGame(rows, marker, identify) : undefined;
  if (marker && renewed && identify(renewed) !== marker.eventId && !inactive.has(identify(renewed))) {
    const content: DocumentData = { ...settings?.content, primaryGame: { gameId: marker.gameId, eventId: identify(renewed) } };
    if (guards) {
      if (guards.length) content.supersededPlayingIds = [...guards];
      else delete content.supersededPlayingIds;
    }
    if (settings) transaction.update(settingsRef, { content });
    else transaction.set(settingsRef, { audience: 'public', content });
    return;
  }
  const clear = !!marker && (inactive.has(marker.eventId) || !verifiedPrimaryGame(rows, marker, identify));
  // Preserve visibility, any in-flight migration marker, and unrelated settings content.
  writeActivityState(transaction, settingsRef, settings, clear, guards);
}

export function clearPrimaryForDeletedEvent(
  transaction: Transaction, settingsRef: DocumentReference, settings: ActivitySettings | undefined, eventId: string, guards?: readonly string[],
) {
  const marker = readPrimaryGame(settings?.content?.primaryGame);
  writeActivityState(transaction, settingsRef, settings, !!marker && (marker.eventId === eventId || guards?.includes(marker.eventId) === true), guards);
}

export async function changePrimaryGame(
  transaction: Transaction, refs: { settings: DocumentReference; events: DocumentReference; deletions: DocumentReference },
  requested: PrimaryGame | null, expected: PrimaryGame | null,
  identify: Identify, identifyGame: (event: ActivityEvent) => string, active: () => boolean = () => true,
) {
  const [current, eventData, deletionData] = await Promise.all([
    transaction.get(refs.settings),
    requested ? transaction.get(refs.events) : null,
    requested ? transaction.get(refs.deletions) : null,
  ]);
  const data = current.data() as ActivitySettings | undefined;
  if (!active() || data?.content?.moving) return false;
  const latest = readPrimaryGame(data?.content?.primaryGame);
  if (!samePrimaryGame(latest, expected)) return false;
  if (requested) {
    const raw = deletionData?.data()?.value;
    const ids: unknown = typeof raw === 'string' ? JSON.parse(raw) : [];
    if (!Array.isArray(ids) || (Array.isArray(data?.content?.supersededPlayingIds) &&
      data.content.supersededPlayingIds.includes(requested.eventId)) || !verifiedPrimaryGame(normalizePrimaryEvents(eventData?.data()?.value, new Set(ids), identifyGame), requested, identify)) return false;
  }
  if (samePrimaryGame(requested, latest)) return true;
  const content = { ...data?.content };
  delete content.primaryGame;
  if (requested) content.primaryGame = requested;
  if (current.exists()) transaction.update(refs.settings, { content });
  else transaction.set(refs.settings, { audience: 'public', content });
  return true;
}

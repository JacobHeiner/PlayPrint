import type { DocumentData, DocumentReference, Transaction } from 'firebase/firestore';
import type { ActivityEvent } from '../domain/models.js';
import { readPrimaryGame, samePrimaryGame, verifiedPrimaryGame, type PrimaryGame } from '../domain/primary-game.js';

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

function clearActivityPrimary(transaction: Transaction, settingsRef: DocumentReference, settings: ActivitySettings) {
  const content = { ...settings.content };
  delete content.primaryGame;
  transaction.update(settingsRef, { content });
}

export function clearPrimaryForActivity(
  transaction: Transaction, settingsRef: DocumentReference, settings: ActivitySettings | undefined,
  events: unknown, deleted: ReadonlySet<string>, identify: Identify, identifyGame: (event: ActivityEvent) => string,
) {
  const marker = readPrimaryGame(settings?.content?.primaryGame);
  if (!settings || !marker || verifiedPrimaryGame(normalizePrimaryEvents(events, deleted, identifyGame), marker, identify)) return;
  // Preserve visibility, any in-flight migration marker, and unrelated settings content.
  clearActivityPrimary(transaction, settingsRef, settings);
}

export function clearPrimaryForDeletedEvent(
  transaction: Transaction, settingsRef: DocumentReference, settings: ActivitySettings | undefined, eventId: string,
) {
  const marker = readPrimaryGame(settings?.content?.primaryGame);
  if (settings && marker?.eventId === eventId) clearActivityPrimary(transaction, settingsRef, settings);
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
    if (!Array.isArray(ids) || !verifiedPrimaryGame(normalizePrimaryEvents(eventData?.data()?.value, new Set(ids), identifyGame), requested, identify)) return false;
  }
  if (samePrimaryGame(requested, latest)) return true;
  const content = { ...data?.content };
  delete content.primaryGame;
  if (requested) content.primaryGame = requested;
  if (current.exists()) transaction.update(refs.settings, { content });
  else transaction.set(refs.settings, { audience: 'public', content });
  return true;
}

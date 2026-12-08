import type { DocumentData, DocumentReference, Transaction } from 'firebase/firestore';
import type { ActivityEvent, ActivityPost } from '../domain/models.js';
import { clearPrimaryForDeletedEvent } from './primary-game-state.js';

export const reviewsKey = 'playprint.reviews.v1';
export const eventsKey = 'playprint.activity.v1';
export const deletedKey = 'playprint.deletedReviewIds';
export const deletedStatusKey = 'playprint.deletedStatusIds';
export const receiptKey = 'playprint.activityReceipts.v1';
const deletionAwareStatusPrefix = 'status:v7-delete-aware:';

export type StatusEntry = Pick<ActivityEvent, 'id' | 'name' | 'time' | 'gameId'>;
export const activityStatusId = (entry: { id?: string; gameId: string; time: number }) =>
  entry.id || 'status:' + entry.gameId + ':' + entry.time;
export const savedActivityStatusId = (entry: StatusEntry, gameIdFor: (entry: StatusEntry) => string) =>
  activityStatusId({ ...entry, gameId: entry.gameId || (!entry.id && typeof entry.name === 'string' ? gameIdFor(entry) : '') });

export function omitDeletedActivityStatuses(
  raw: string | null, ids: ReadonlySet<string>, identify: (entry: StatusEntry) => string,
): string | null {
  if (!ids.size || raw === null) return raw;
  const rows: unknown = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error('Invalid saved play activity');
  const remaining = rows.filter((row: StatusEntry | null) => !row || typeof row !== 'object' || !ids.has(identify(row)));
  return remaining.length === rows.length ? raw : JSON.stringify(remaining);
}

export function createDeletionAwareStatusId() {
  return deletionAwareStatusPrefix +
    (globalThis.crypto?.randomUUID?.() || Date.now() + ':' + Math.random().toString(36).slice(2));
}

// An app-level cutover in the document ID, not a timestamp or authorization check.
// Existing published status IDs are unchanged, including any undetectable old orphans.
export function isDeletionAwareStatusPost(post: Pick<ActivityPost, 'type' | 'postId' | 'authorId'>) {
  if (post.type !== 'status' || !post.postId || !post.authorId) return false;
  const start = encodeURIComponent(post.authorId + ':' + deletionAwareStatusPrefix);
  return post.postId.startsWith(start) && post.postId.length > start.length;
}

function containsId(raw: unknown, id: string) {
  if (typeof raw !== 'string') return false;
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values)) throw new Error('Invalid activity deletions');
  return values.includes(id);
}

export function invalidateActivityReceipts(
  receipts: Record<string, string>, key: string, before: string | null, after: string,
) {
  if ((key !== reviewsKey && key !== eventsKey) || before === after) return false;
  const prefix = key === reviewsKey ? 'review:' : '';
  const collect = (raw: string | null) => new Map<string, unknown>(
    (JSON.parse(raw ?? '[]') as { id?: string }[]).map(row => [row?.id || '', row]),
  );
  let changed = false;
  try {
    const old = collect(before);
    const next = collect(after);
    const legacyEventsChanged = key === eventsKey && (old.has('') || next.has(''));
    for (const [id, row] of next) {
      if (samePost(old.get(id), row)) continue;
      changed = deleteReceipt(prefix + id) || changed;
    }
    if (legacyEventsChanged) {
      for (const id of Object.keys(receipts)) {
        if (id.startsWith('status:')) changed = deleteReceipt(id) || changed;
      }
    }
    for (const id of old.keys()) {
      if (!next.has(id)) changed = deleteReceipt(prefix + id) || changed;
    }
  } catch {
    for (const id of Object.keys(receipts)) {
      if (id.startsWith('review:') === (key === reviewsKey)) changed = deleteReceipt(id) || changed;
    }
  }
  return changed;

  function deleteReceipt(id: string) {
    if (!Object.hasOwn(receipts, id)) return false;
    delete receipts[id];
    return true;
  }
}

export interface ActivityChange {
  post: DocumentReference;
  source: DocumentReference;
  expectedSource: string | null;
  tombstones?: DocumentReference;
  reviewId?: string;
  statusGuard?: { tombstones: DocumentReference; id: string };
  payload?: DocumentData;
  visibility?: { settings: DocumentReference; archive: DocumentReference; marker: DocumentReference };
}

function samePost(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
    return false;
  const entries = Object.entries(a);
  return entries.length === Object.keys(b).length &&
    entries.every(([key, value]) => Object.hasOwn(b, key) && samePost(value, (b as Record<string, unknown>)[key]));
}

export async function applyActivityChange(transaction: Transaction, change: ActivityChange) {
  const current = await transaction.get(change.source);
  if ((current.data()?.value ?? null) !== change.expectedSource) return false;
  if (change.tombstones && change.reviewId) {
    const tombstones = await transaction.get(change.tombstones);
    const ids = JSON.parse(tombstones.data()?.value ?? '[]') as string[];
    if (ids.includes(change.reviewId)) return false;
  }
  if (change.statusGuard) {
    const { tombstones, id } = change.statusGuard;
    if (containsId((await transaction.get(tombstones)).data()?.value, id)) return false;
  }
  const visibility = change.visibility;
  const settings = visibility ? (await transaction.get(visibility.settings)).data() : undefined;
  if (settings?.content?.moving) return false;
  const archived = visibility && settings?.audience && settings.audience !== 'public';
  const target = archived ? visibility.archive : change.post;
  const existing = await transaction.get(target);
  const saved = existing.data();
  const payload = change.payload?.type === 'status' && typeof change.payload.feedShared !== 'boolean' &&
      saved?.type === 'status' && saved.authorId === change.payload.authorId && typeof saved.feedShared === 'boolean'
    ? { ...change.payload, feedShared: saved.feedShared } : change.payload;
  if (!payload) {
    if (existing.exists()) transaction.delete(target);
  } else if (!existing.exists() || !samePost(saved, payload)) {
    if (archived && !existing.exists()) {
      transaction.set(visibility.marker, {
        authorId: payload.authorId,
        section: payload.type === 'review' ? 'reviews' : 'activity',
      });
    }
    transaction.set(target, payload);
  }
  return true;
}

export interface StatusDeletion {
  authorId: string;
  id: string;
  intent: DocumentReference;
  events: DocumentReference;
  publicCopy: DocumentReference;
  protected?: { settings: DocumentReference; copy: DocumentReference };
  identify: (entry: StatusEntry) => string;
  timestamp: () => unknown;
}

export async function removePublishedStatus(transaction: Transaction, request: StatusDeletion) {
  const intent = await transaction.get(request.intent);
  if (!containsId(intent.data()?.value, request.id)) return false;
  const settings = request.protected ? (await transaction.get(request.protected.settings)).data() : undefined;
  if (settings?.content?.moving) return false;
  const events = await transaction.get(request.events);
  const value = events.data()?.value ?? null;
  const remaining = omitDeletedActivityStatuses(value, new Set([request.id]), request.identify);

  const refs = request.protected ? [request.publicCopy, request.protected.copy] : [request.publicCopy];
  const copies = await Promise.all(refs.map(ref => transaction.get(ref)));
  if (request.protected) clearPrimaryForDeletedEvent(transaction, request.protected.settings, settings, request.id);
  // Delete the exact source entry alongside its copies so stale clients cannot publish it again.
  if (remaining !== value) transaction.set(request.events, {
    ...events.data(), value: remaining, updatedAt: request.timestamp(),
  });
  for (const [i, ref] of refs.entries()) {
    const copy = copies[i].data();
    if (copy?.type === 'status' && copy.authorId === request.authorId) transaction.delete(ref);
  }
  return true;
}

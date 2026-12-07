import type { DocumentData, DocumentReference, Transaction } from 'firebase/firestore';

export const reviewsKey = 'playprint.reviews.v1';
export const eventsKey = 'playprint.activity.v1';
export const deletedKey = 'playprint.deletedReviewIds';
export const receiptKey = 'playprint.activityReceipts.v1';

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
  const visibility = change.visibility;
  const settings = visibility ? (await transaction.get(visibility.settings)).data() : undefined;
  if (settings?.content?.moving) return false;
  const archived = visibility && settings?.audience && settings.audience !== 'public';
  const target = archived ? visibility.archive : change.post;
  const existing = await transaction.get(target);
  if (!change.payload) {
    if (existing.exists()) transaction.delete(target);
  } else if (!existing.exists() || !samePost(existing.data(), change.payload)) {
    if (archived && !existing.exists()) {
      transaction.set(visibility.marker, {
        authorId: change.payload.authorId,
        section: change.payload.type === 'review' ? 'reviews' : 'activity',
      });
    }
    transaction.set(target, change.payload);
  }
  return true;
}

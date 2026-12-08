import type { ActivityEvent, ActivityPost } from '../domain/models.js';
import { continuingPrimaryGame, publishedPrimaryEventId, readPrimaryGame, samePrimaryGame, verifiedPrimaryGame, type PrimaryGame } from '../domain/primary-game.js';
import { activitySectionRef, activityVisibilityAvailable } from './activity-visibility.js';
import { activityStatusId, deletedStatusKey, eventsKey, isDeletionAwareStatusPost, localPlayingGuardKey, readSupersededPlayingIds } from './activity-sync.js';
import { pp680FlushNow } from './account-sync.js';
import { changePrimaryGame } from './primary-game-state.js';
import { gameKey } from './catalog.js';
import { db, fs } from './profiles.js';
import { readPref, writePref } from './preferences.js';
import { session } from './runtime.js';

/** Safe signal for a reader that only has status records from its audience-authorized source. */
export function verifiedSharedPrimaryGame<T extends ActivityPost>(
  authorId: string, posts: readonly T[], selection: PrimaryGame | null | undefined,
): T | undefined {
  const matching = posts.filter(post => post.authorId === authorId && post.type === 'status');
  const exact = verifiedPrimaryGame(matching, selection, post => publishedPrimaryEventId(authorId, post.postId));
  return exact && isDeletionAwareStatusPost(exact) ? exact : undefined;
}

type OwnerCache = { uid: string; value: PrimaryGame | null; ready: boolean; busy: boolean; request: number; suppressed?: PrimaryGame; choosing?: PrimaryGame };
let owner: OwnerCache | undefined;
let requestCounter = 0;

function ownerCache(uid: string) {
  if (owner?.uid !== uid) owner = { uid, value: null, ready: false, busy: false, request: ++requestCounter };
  return owner;
}

export function ownerPlayingGuards() {
  return readSupersededPlayingIds(readPref<unknown>(localPlayingGuardKey, []));
}

export function mergeOwnerPlayingGuards(ids: ReadonlySet<string> | readonly string[]) {
  const current = ownerPlayingGuards();
  const merged = new Set([...current, ...ids]);
  if (merged.size !== current.size) writePref(localPlayingGuardKey, [...merged]);
}

export function ownerPrimaryGame() {
  const marker = owner?.uid === session.uid && owner?.ready && !samePrimaryGame(owner.value, owner.suppressed) ? owner.value : null;
  return marker && !ownerPlayingGuards().has(marker.eventId) ? marker : null;
}

export function effectiveOwnerPrimaryGame(events: readonly ActivityEvent[]) {
  const marker = ownerPrimaryGame();
  const newer = continuingPrimaryGame(events, marker, activityStatusId);
  return newer && !ownerPlayingGuards().has(activityStatusId(newer)) ?
    { gameId: newer.gameId, eventId: activityStatusId(newer) } : marker;
}

export function storedOwnerPrimaryGame() {
  // The stored marker is still needed for compare-and-set after its UI badge is suppressed.
  return owner?.uid === session.uid && owner?.ready ? owner.value : null;
}

export function ownerPrimaryBusy() {
  return owner?.uid === session.uid && !!owner?.busy;
}

export function ensureOwnerPrimaryGame(refresh: () => void, fresh = false) {
  const uid = session.uid;
  if (!uid || !fs || !db) return;
  const state = ownerCache(uid);
  if (state.busy || (!fresh && state.ready)) return;
  const rev = state.request = ++requestCounter;
  state.busy = true;
  void fs.getDocFromServer(activitySectionRef(fs, db, uid, 'activity')).then(snapshot => {
    if (session.uid !== uid || owner !== state || state.request !== rev) return;
    const content = snapshot.data()?.content;
    mergeOwnerPlayingGuards(readSupersededPlayingIds(content?.supersededPlayingIds));
    state.value = readPrimaryGame(content?.primaryGame);
    if (!samePrimaryGame(state.value, state.suppressed)) delete state.suppressed;
    state.ready = true;
  }).catch(() => {
    if (owner === state && state.request === rev) state.ready = true;
  }).finally(() => {
    if (session.uid !== uid || owner !== state || state.request !== rev) return;
    state.busy = false;
    refresh();
  });
}

export function invalidateOwnerPrimaryAfterStatusChange(events: readonly ActivityEvent[]) {
  const state = owner;
  if (!state || state.uid !== session.uid) return;
  const affected = state.choosing || state.value;
  if (affected && !verifiedPrimaryGame(events, affected, activityStatusId) &&
      !continuingPrimaryGame(events, affected, activityStatusId)) {
    state.suppressed = affected;
    state.value = null;
    state.ready = false;
    state.busy = false;
    delete state.choosing;
    state.request = ++requestCounter;
  } else if (state.busy && !state.choosing) {
    // A pending read started before the local activity changed.
    state.busy = false;
    state.request = ++requestCounter;
  }
}

export async function setOwnerPrimaryGame(requested: PrimaryGame | null, expected: PrimaryGame | null) {
  const uid = session.uid;
  if (!uid || !fs || !db) return false;
  const state = ownerCache(uid);
  if (state.busy) return false;
  const revision = state.request = ++requestCounter;
  const active = () => session.uid === uid && owner === state && state.request === revision;
  state.busy = true;
  state.choosing = requested || undefined;
  try {
    if ((requested && !await pp680FlushNow(eventsKey)) || !active() || !await activityVisibilityAvailable(fs, db) || !active()) return false;
    const setting = activitySectionRef(fs, db, uid, 'activity');
    const privatePref = (key: string) => fs.doc(db, 'apps', 'playprint', 'users', uid, 'preferences', key);
    const saved = await fs.runTransaction(db, transaction => changePrimaryGame(transaction, {
      settings: setting, events: privatePref(eventsKey), deletions: privatePref(deletedStatusKey),
    }, requested, expected, activityStatusId, gameKey, active));
    if (!saved || !active()) return false;
    state.value = requested;
    delete state.suppressed;
    state.ready = true;
    return true;
  } catch {
    return false;
  } finally {
    if (active()) {
      state.busy = false;
      delete state.choosing;
      // Failed comparisons can mean another device changed the selection; the UI may refetch.
      if (!samePrimaryGame(state.value, requested)) state.ready = false;
    }
  }
}

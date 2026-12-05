import type { Firestore, FirestoreApi } from './firebase-types.js';
import { errorCode } from './firebase-types.js';
import {
  emptyAchievementState,
  reduceAchievementActivity,
  type AchievementAccountState,
  type AchievementActivitySignal,
  type AchievementMigrationState,
} from '../domain/achievement-engine.js';
import { buildPublicAchievementSnapshot } from '../domain/achievement-presentation.js';

interface AchievementContext {
  fs: FirestoreApi;
  db: Firestore;
  uid: string;
}

const root = ['apps', 'playprint', 'users'] as const;
let context: AchievementContext | null = null;
let flushPromise: Promise<void> | null = null;
let onlineListenerAdded = false;
let cachedState: AchievementAccountState | null = null;
let cachedAt = 0;
let readPromise: Promise<AchievementAccountState | null> | null = null;
const stateListeners = new Set<(state: AchievementAccountState) => void>();
export interface AchievementCelebrationRecord {
  id: string;
  unlocks: { id: string; achievementId: string; tier?: number; xp: number; retroactive: boolean }[];
  rewards: { rewardId: string; xp: number; source: string }[];
  totalXP: number;
  retroactive: boolean;
  acknowledgedAt?: unknown;
  claimedBy?: string | null;
  claimUntil?: number | null;
}
const celebrationListeners = new Set<(records: AchievementCelebrationRecord[]) => void>();
let celebrationUnsubscribe: (() => void) | null = null;

function watchCelebrations(ctx: AchievementContext) {
  celebrationUnsubscribe?.();
  celebrationUnsubscribe = null;
  if (!celebrationListeners.size) return;
  const celebrations = ctx.fs.collection(stateRef(ctx), 'celebrations');
  celebrationUnsubscribe = ctx.fs.onSnapshot(ctx.fs.query(
    celebrations,
    ctx.fs.where('acknowledgedAt', '==', null),
    ctx.fs.limit(200),
  ), snapshot => {
    if (context?.uid !== ctx.uid) return;
    const records = snapshot.docs.map(document => ({ id: document.id, ...document.data() } as AchievementCelebrationRecord));
    celebrationListeners.forEach(listener => listener(records));
  }, error => console.warn('Achievement celebrations sync', errorCode(error) || 'unavailable'));
}

function accountKey(uid: string) {
  return `playprint.account.playprint-4fae8.${uid}.achievementOutbox.v1`;
}

function safeDocumentId(value: string) {
  const encoded = encodeURIComponent(value);
  return encoded.length <= 1200 ? encoded : encoded.slice(0, 1100) + '-' + encoded.length;
}

function stateRef(ctx: AchievementContext) {
  return ctx.fs.doc(ctx.db, ...root, ctx.uid, 'achievementState', 'summary');
}

function sharedSectionRef(ctx: AchievementContext) {
  return ctx.fs.doc(ctx.db, 'apps', 'playprint', 'profileSections', ctx.uid, 'sections', 'achievements');
}

function cacheState(ctx: AchievementContext, state: AchievementAccountState) {
  if (context?.uid !== ctx.uid) return;
  cachedState = state;
  cachedAt = Date.now();
  stateListeners.forEach(listener => listener(state));
}

function eventRef(ctx: AchievementContext, id: string) {
  return ctx.fs.doc(ctx.db, ...root, ctx.uid, 'achievementState', 'summary', 'activityEvents', safeDocumentId(id));
}

function outbox(): AchievementActivitySignal[] {
  if (!context) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(accountKey(context.uid)) || '[]') as unknown;
    return Array.isArray(parsed) ? parsed.filter(isSignal) : [];
  } catch {
    return [];
  }
}

function storeOutbox(items: AchievementActivitySignal[]) {
  if (!context) return;
  try {
    const key = accountKey(context.uid);
    if (items.length) localStorage.setItem(key, JSON.stringify(items));
    else localStorage.removeItem(key);
  } catch {
    // The app's existing account data remains intact if local storage is full.
  }
}

function isSignal(value: unknown): value is AchievementActivitySignal {
  if (!value || typeof value !== 'object') return false;
  const signal = value as AchievementActivitySignal;
  return typeof signal.id === 'string' && signal.id.length > 0 &&
    Number.isFinite(signal.occurredAt) &&
    (!signal.progress || typeof signal.progress === 'object') &&
    (!signal.unlock || Array.isArray(signal.unlock)) &&
    (signal.groupId === undefined || typeof signal.groupId === 'string');
}

export function initializeAchievementStore(fs: FirestoreApi, db: Firestore, uid: string) {
  const accountChanged = context?.uid !== uid;
  if (context?.uid !== uid) {
    cachedState = null;
    cachedAt = 0;
    readPromise = null;
  }
  context = { fs, db, uid };
  if (accountChanged || (celebrationListeners.size && !celebrationUnsubscribe)) watchCelebrations(context);
  if (!onlineListenerAdded && typeof window !== 'undefined') {
    onlineListenerAdded = true;
    window.addEventListener('online', () => void flushAchievementOutbox());
  }
  void flushAchievementOutbox();
}

export async function recordAchievementActivity(signal: AchievementActivitySignal) {
  if (!isSignal(signal)) return false;
  const ctx = context;
  if (!ctx) return false;
  const pending = outbox();
  if (!pending.some(item => item.id === signal.id)) {
    pending.push(signal);
    storeOutbox(pending);
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  try {
    await commitSignal(ctx, signal);
    storeOutbox(outbox().filter(item => item.id !== signal.id));
    return true;
  } catch (error) {
    console.warn('Achievement sync', errorCode(error) || 'unavailable');
    return false;
  }
}

async function commitSignal(ctx: AchievementContext, signal: AchievementActivitySignal) {
  const summary = stateRef(ctx);
  const marker = eventRef(ctx, signal.id);
  const celebrationKey = signal.groupId || `${signal.id}:unlock-group`;
  const celebrationId = safeDocumentId(celebrationKey);
  const celebrationRef = ctx.fs.doc(summary, 'celebrations', celebrationId);
  const sharedSection = sharedSectionRef(ctx);
  let committedState: AchievementAccountState | null = null;
  await ctx.fs.runTransaction(ctx.db, async transaction => {
    const [processed, saved, shared] = await Promise.all([
      transaction.get(marker), transaction.get(summary), transaction.get(sharedSection),
    ]);
    if (processed.exists()) return;
    const current = saved.exists() ? saved.data() as unknown as AchievementAccountState : emptyAchievementState();
    const reduction = reduceAchievementActivity(current, signal);
    committedState = reduction.state;
    const collectionRewards = reduction.rewards.filter(reward => reward.source === 'collection');
    const needsCelebration = reduction.unlocks.length > 0 || collectionRewards.length > 0;
    const savedCelebration = needsCelebration ? await transaction.get(celebrationRef) : null;
    transaction.set(summary, reduction.state);
    transaction.set(marker, {
      id: signal.id,
      occurredAt: signal.occurredAt,
      retroactive: signal.retroactive === true,
      ...(signal.groupId ? { groupId: signal.groupId } : {}),
      ...(signal.details ? { details: signal.details } : {}),
      rewardIds: reduction.rewards.map(reward => reward.rewardId),
      appliedAt: ctx.fs.serverTimestamp(),
    });
    for (const reward of reduction.rewards) {
      transaction.set(ctx.fs.doc(summary, 'rewardLedger', safeDocumentId(reward.rewardId)), {
        ...reward,
        grantedAt: ctx.fs.serverTimestamp(),
        sourceEventId: signal.id,
      });
    }
    if (needsCelebration) {
      const oldCelebration = savedCelebration?.exists() ? savedCelebration.data() : {};
      const unlocks = [...(Array.isArray(oldCelebration.unlocks) ? oldCelebration.unlocks : []), ...reduction.unlocks]
        .filter((item, index, all) => all.findIndex(candidate => candidate.id === item.id) === index);
      const rewards = [...(Array.isArray(oldCelebration.rewards) ? oldCelebration.rewards : []), ...reduction.rewards]
        .filter((item, index, all) => all.findIndex(candidate => candidate.rewardId === item.rewardId) === index);
      const hasNewCelebrationContent = unlocks.length !== (Array.isArray(oldCelebration.unlocks) ? oldCelebration.unlocks.length : 0) ||
        rewards.length !== (Array.isArray(oldCelebration.rewards) ? oldCelebration.rewards.length : 0);
      transaction.set(celebrationRef, {
        id: celebrationKey,
        unlocks,
        rewards,
        totalXP: rewards.reduce((total, item) => total + item.xp, 0),
        retroactive: oldCelebration.retroactive === true || signal.retroactive === true,
        acknowledgedAt: hasNewCelebrationContent ? null : oldCelebration.acknowledgedAt ?? null,
        createdAt: oldCelebration.createdAt || ctx.fs.serverTimestamp(),
      });
    }
    const sharedData = shared.exists() ? shared.data() : {};
    if (sharedData.audience && sharedData.audience !== 'private') {
      const content = sharedData.content && typeof sharedData.content === 'object' ? sharedData.content : {};
      const progression = buildPublicAchievementSnapshot(reduction.state);
      if (JSON.stringify(content.progression) !== JSON.stringify(progression)) {
        transaction.set(sharedSection, { ...sharedData, content: { ...content, progression } });
      }
    }
  });
  if (committedState) cacheState(ctx, committedState);
}

export function flushAchievementOutbox() {
  if (flushPromise) return flushPromise;
  flushPromise = (async () => {
    const ctx = context;
    if (!ctx || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    const initial = outbox();
    for (const signal of initial) {
      if (context?.uid !== ctx.uid) return;
      try {
        await commitSignal(ctx, signal);
        storeOutbox(outbox().filter(item => item.id !== signal.id));
      } catch {
        return;
      }
    }
  })().finally(() => { flushPromise = null; });
  return flushPromise;
}

export function getCachedAchievementState() {
  return cachedState;
}

export function isAchievementStateCacheFresh(maxAgeMs = 30000) {
  return !!cachedState && Date.now() - cachedAt < Math.max(0, maxAgeMs);
}

export function subscribeAchievementState(listener: (state: AchievementAccountState) => void) {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

/** A single account-scoped Firestore listener feeds durable, unacknowledged celebration records. */
export function subscribeAchievementCelebrations(listener: (records: AchievementCelebrationRecord[]) => void) {
  celebrationListeners.add(listener);
  if (context && !celebrationUnsubscribe) watchCelebrations(context);
  return () => {
    celebrationListeners.delete(listener);
    if (!celebrationListeners.size) {
      celebrationUnsubscribe?.();
      celebrationUnsubscribe = null;
    }
  };
}

export async function readAchievementState(maxAgeMs = 30000): Promise<AchievementAccountState | null> {
  const ctx = context;
  if (!ctx) return null;
  if (cachedState && Date.now() - cachedAt < Math.max(0, maxAgeMs)) return cachedState;
  if (readPromise) return readPromise;
  readPromise = ctx.fs.getDocFromServer(stateRef(ctx)).then(snapshot => {
    const state = snapshot.exists() ? snapshot.data() as unknown as AchievementAccountState : emptyAchievementState();
    cacheState(ctx, state);
    return state;
  }).finally(() => { readPromise = null; });
  return readPromise;
}

export async function readUnacknowledgedAchievementCelebrations(limit = 100) {
  const ctx = context;
  if (!ctx) return [];
  const celebrations = ctx.fs.collection(stateRef(ctx), 'celebrations');
  const snapshot = await ctx.fs.getDocsFromServer(ctx.fs.query(
    celebrations,
    ctx.fs.where('acknowledgedAt', '==', null),
    ctx.fs.limit(Math.max(1, Math.min(200, Math.floor(limit)))),
  ));
  return snapshot.docs.map(document => document.data());
}

export async function acknowledgeAchievementCelebration(id: string) {
  const ctx = context;
  if (!ctx || !id) return false;
  const summary = stateRef(ctx);
  const ref = ctx.fs.doc(summary, 'celebrations', safeDocumentId(id));
  return ctx.fs.runTransaction(ctx.db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists() || snapshot.data().acknowledgedAt) return false;
    transaction.update(ref, { acknowledgedAt: ctx.fs.serverTimestamp(), claimedBy: null, claimUntil: null });
    return true;
  });
}

/** Claims playback across devices without changing ownership or the reward ledger. */
export async function claimAchievementCelebration(id: string, claimant: string, now = Date.now(), leaseMs = 10 * 60 * 1000) {
  const ctx = context;
  if (!ctx || !id || !claimant) return false;
  const ref = ctx.fs.doc(stateRef(ctx), 'celebrations', safeDocumentId(id));
  return ctx.fs.runTransaction(ctx.db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) return false;
    const record = snapshot.data();
    if (record.acknowledgedAt) return false;
    const claimUntil = Number(record.claimUntil || 0);
    if (record.claimedBy && record.claimedBy !== claimant && claimUntil > now) return false;
    transaction.update(ref, { claimedBy: claimant, claimUntil: now + leaseMs });
    return true;
  });
}

export async function updateAchievementMigration(migration: AchievementMigrationState) {
  const ctx = context;
  if (!ctx) return false;
  const summary = stateRef(ctx);
  let updatedState = emptyAchievementState();
  const sharedSection = sharedSectionRef(ctx);
  await ctx.fs.runTransaction(ctx.db, async transaction => {
    const [snapshot, shared] = await Promise.all([transaction.get(summary), transaction.get(sharedSection)]);
    const state = snapshot.exists() ? snapshot.data() as unknown as AchievementAccountState : emptyAchievementState();
    updatedState = { ...state, migration: { ...migration } };
    transaction.set(summary, updatedState);
    const sharedData = shared.exists() ? shared.data() : {};
    if (sharedData.audience && sharedData.audience !== 'private') {
      const content = sharedData.content && typeof sharedData.content === 'object' ? sharedData.content : {};
      const progression = buildPublicAchievementSnapshot(updatedState);
      if (JSON.stringify(content.progression) !== JSON.stringify(progression)) {
        transaction.set(sharedSection, { ...sharedData, content: { ...content, progression } });
      }
    }
  });
  cacheState(ctx, updatedState);
  return true;
}

export async function runAchievementMigration(buildSignals: () => AchievementActivitySignal[]) {
  const ctx = context;
  if (!ctx || (typeof navigator !== 'undefined' && !navigator.onLine)) return false;
  const current = await readAchievementState();
  if (current?.migration?.version === 1 && current.migration.status === 'complete') return true;

  let cursor = current?.migration?.cursor || '';
  await updateAchievementMigration({ version: 1, status: 'running', source: 'account-activity', cursor });
  const ordered = buildSignals()
    .map(signal => ({ ...signal, retroactive: true, groupId: 'retroactive:migration:v1' }))
    .sort((left, right) => left.occurredAt - right.occurredAt ||
      (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
  const pending = ordered;
  for (let index = 0; index < pending.length; index += 1) {
    const signal = pending[index];
    if (!await recordAchievementActivity(signal)) return false;
    cursor = signal.id;
    if ((index + 1) % 20 === 0) {
      await updateAchievementMigration({ version: 1, status: 'running', source: 'account-activity', cursor });
    }
  }
  await updateAchievementMigration({
    version: 1,
    status: 'complete',
    source: 'account-activity',
    cursor: pending.at(-1)?.id || cursor,
    completedAt: Date.now(),
  });
  return true;
}

import { errorCode } from './firebase-types.js';
import { emptyAchievementState, reduceAchievementActivity, } from '../domain/achievement-engine.js';
import { buildPublicAchievementSnapshot } from '../domain/achievement-presentation.js';
import { achievementsById, achievementsByProgressKey } from '../domain/achievement-catalog.js';
import { isLegacyAchievementEligible } from '../domain/achievement-release.js';
import { saveReceivedNotifications } from './notifications.js';
import { readOwnedSharedStatus } from './status-interactions.js';
import { incomingCommentSignals, incomingReactionSignals } from '../domain/social-achievements.js';
const root = ['apps', 'playprint', 'users'];
let context = null;
const flushPromises = new Map();
const socialEvidencePromises = new Map();
const socialOutboxPromises = new Map();
const blockedSocialOutboxUids = new Set();
let onlineListenerAdded = false;
let cachedState = null;
let cachedAt = 0;
let readPromise = null;
const stateListeners = new Set();
const celebrationListeners = new Set();
let celebrationUnsubscribe = null;
function watchCelebrations(ctx) {
    celebrationUnsubscribe?.();
    celebrationUnsubscribe = null;
    if (!celebrationListeners.size)
        return;
    const celebrations = ctx.fs.collection(stateRef(ctx), 'celebrations');
    celebrationUnsubscribe = ctx.fs.onSnapshot(ctx.fs.query(celebrations, ctx.fs.where('acknowledgedAt', '==', null), ctx.fs.limit(200)), snapshot => {
        if (context?.uid !== ctx.uid)
            return;
        const records = snapshot.docs.map(document => ({ id: document.id, ...document.data() }));
        celebrationListeners.forEach(listener => listener(records));
    }, error => console.warn('Achievement celebrations sync', errorCode(error) || 'unavailable'));
}
function accountKey(uid) {
    return `playprint.account.playprint-4fae8.${uid}.achievementOutbox.v1`;
}
function socialOutboxKey(uid) {
    return `playprint.account.playprint-4fae8.${uid}.socialEvidenceOutbox.v1`;
}
function socialOutbox(uid) {
    try {
        const value = JSON.parse(localStorage.getItem(socialOutboxKey(uid)) || '[]');
        return Array.isArray(value) ? value.filter((row) => !!row && typeof row === 'object' && typeof row.id === 'string' &&
            row.actorUid === uid && typeof row.recipientUid === 'string' && row.recipientUid !== uid &&
            (row.kind === 'reaction' || row.kind === 'comment') && typeof row.postId === 'string' &&
            typeof row.postType === 'string' && (row.kind !== 'reaction' || typeof row.reaction === 'string') &&
            (row.kind !== 'comment' || ((row.collectionName === 'comments' || row.collectionName === 'commentReplies') &&
                typeof row.commentId === 'string' && typeof row.text === 'string'))).slice(-50) : [];
    }
    catch {
        return [];
    }
}
function saveSocialOutbox(uid, rows) {
    try {
        const key = socialOutboxKey(uid);
        if (rows.length)
            localStorage.setItem(key, JSON.stringify(rows.slice(-50)));
        else
            localStorage.removeItem(key);
        return true;
    }
    catch {
        // Social actions remain available if local storage is unavailable.
        return false;
    }
}
/** Persist an intent before its original interaction write, without coupling the two writes. */
export function queueSocialAchievementEvidence(intent) {
    if (!context || context.uid !== intent.actorUid || intent.actorUid === intent.recipientUid)
        return false;
    const rows = socialOutbox(intent.actorUid);
    const existing = rows.findIndex(row => row.id === intent.id);
    if (existing !== -1) {
        rows[existing] = intent;
        return saveSocialOutbox(intent.actorUid, rows);
    }
    if (rows.length >= 50)
        return false;
    rows.push(intent);
    return saveSocialOutbox(intent.actorUid, rows);
}
export function cancelSocialAchievementEvidence(actorUid, id) {
    saveSocialOutbox(actorUid, socialOutbox(actorUid).filter(row => row.id !== id));
}
export function updateQueuedSocialAchievementComment(actorUid, postId, collectionName, commentId, text) {
    const id = `${postId}__comment__${commentId}`;
    const rows = socialOutbox(actorUid);
    const index = rows.findIndex(row => row.id === id && row.kind === 'comment');
    if (index < 0)
        return false;
    rows[index] = { ...rows[index], collectionName, text };
    return saveSocialOutbox(actorUid, rows);
}
async function flushSocialAchievementOutbox(ctx) {
    if (blockedSocialOutboxUids.has(ctx.uid))
        return;
    for (const intent of socialOutbox(ctx.uid)) {
        if (context?.uid !== ctx.uid)
            return;
        const source = intent.kind === 'reaction'
            ? ctx.fs.doc(ctx.db, 'apps', 'playprint', 'activity', intent.postId, 'reactions', intent.actorUid)
            : ctx.fs.doc(ctx.db, 'apps', 'playprint', 'activity', intent.postId, intent.collectionName, intent.commentId);
        let sourceSnapshot;
        try {
            sourceSnapshot = await ctx.fs.getDocFromServer(source);
        }
        catch (error) {
            if (errorCode(error) === 'permission-denied')
                blockedSocialOutboxUids.add(ctx.uid);
            throw error;
        }
        if (!sourceSnapshot.exists()) {
            cancelSocialAchievementEvidence(ctx.uid, intent.id);
            continue;
        }
        const sourceData = sourceSnapshot.data();
        const sourceMatches = intent.kind === 'reaction'
            ? sourceData.reaction === intent.reaction
            : sourceData.authorId === intent.actorUid && sourceData.text === intent.text && sourceData.deleted !== true;
        if (!sourceMatches) {
            cancelSocialAchievementEvidence(ctx.uid, intent.id);
            continue;
        }
        const inbox = ctx.fs.doc(ctx.db, 'apps', 'playprint', 'socialAchievementInboxes', intent.recipientUid, 'events', intent.id);
        const evidence = {
            kind: intent.kind,
            recipientUid: intent.recipientUid,
            actorUid: intent.actorUid,
            postId: intent.postId,
            postType: intent.postType,
            ...(intent.kind === 'reaction' ? { reaction: intent.reaction } : {
                collectionName: intent.collectionName,
                commentId: intent.commentId,
                text: intent.text,
            }),
            createdAt: ctx.fs.serverTimestamp(),
        };
        try {
            await ctx.fs.setDoc(inbox, evidence);
            cancelSocialAchievementEvidence(ctx.uid, intent.id);
        }
        catch (error) {
            if (errorCode(error) === 'permission-denied')
                blockedSocialOutboxUids.add(ctx.uid);
            // Keep the intent for a later account start/reconnect. Denial never blocks the social write.
            return;
        }
    }
}
/** Delivers only this account's queued sender intents after a successful social write. */
export function flushSocialAchievementDelivery() {
    const ctx = context;
    if (!ctx || (typeof navigator !== 'undefined' && !navigator.onLine))
        return Promise.resolve();
    const existing = socialOutboxPromises.get(ctx.uid);
    if (existing)
        return existing;
    const promise = flushSocialAchievementOutbox(ctx)
        .catch(error => console.warn('Social evidence delivery', errorCode(error) || 'unavailable'))
        .finally(() => { socialOutboxPromises.delete(ctx.uid); });
    socialOutboxPromises.set(ctx.uid, promise);
    return promise;
}
function safeDocumentId(value) {
    const encoded = encodeURIComponent(value);
    return encoded.length <= 1200 ? encoded : encoded.slice(0, 1100) + '-' + encoded.length;
}
function stateRef(ctx) {
    return ctx.fs.doc(ctx.db, ...root, ctx.uid, 'achievementState', 'summary');
}
function sharedSectionRef(ctx) {
    return ctx.fs.doc(ctx.db, 'apps', 'playprint', 'profileSections', ctx.uid, 'sections', 'achievements');
}
function cacheState(ctx, state) {
    if (context?.uid !== ctx.uid)
        return;
    cachedState = state;
    cachedAt = Date.now();
    stateListeners.forEach(listener => listener(state));
}
function eventRef(ctx, id) {
    return ctx.fs.doc(ctx.db, ...root, ctx.uid, 'achievementState', 'summary', 'activityEvents', safeDocumentId(id));
}
function outbox(uid = context?.uid) {
    if (!uid)
        return [];
    try {
        const parsed = JSON.parse(localStorage.getItem(accountKey(uid)) || '[]');
        return Array.isArray(parsed) ? parsed.filter(isSignal) : [];
    }
    catch {
        return [];
    }
}
function storeOutbox(items, uid = context?.uid) {
    if (!uid)
        return;
    try {
        const key = accountKey(uid);
        if (items.length)
            localStorage.setItem(key, JSON.stringify(items));
        else
            localStorage.removeItem(key);
    }
    catch {
        // The app's existing account data remains intact if local storage is full.
    }
}
function isSignal(value) {
    if (!value || typeof value !== 'object')
        return false;
    const signal = value;
    return typeof signal.id === 'string' && signal.id.length > 0 &&
        Number.isFinite(signal.occurredAt) &&
        (!signal.progress || typeof signal.progress === 'object') &&
        (!signal.unlock || Array.isArray(signal.unlock)) &&
        (!signal.legacyAward || ((signal.legacyAward.achievementId === 'achievement-63' || signal.legacyAward.achievementId === 'achievement-64') &&
            Number.isFinite(signal.legacyAward.registeredAt) && signal.legacyAward.registeredAt > 0)) &&
        (signal.groupId === undefined || typeof signal.groupId === 'string');
}
/** Records an eligible legacy award in the normal account-owned transaction and reward/celebration ledger. */
export async function recordLegacyAchievementAward(id, registeredAt) {
    const ctx = context;
    if (!ctx || !isLegacyAchievementEligible(id, registeredAt))
        return false;
    return recordAchievementActivity({
        id: `legacy-award:${id}:registration:${Math.floor(registeredAt)}`,
        occurredAt: Date.now(),
        retroactive: true,
        groupId: `legacy-registration:${Math.floor(registeredAt)}`,
        legacyAward: { achievementId: id, registeredAt: Math.floor(registeredAt) },
    });
}
export function initializeAchievementStore(fs, db, uid) {
    const accountChanged = context?.uid !== uid;
    if (context?.uid !== uid) {
        cachedState = null;
        cachedAt = 0;
        readPromise = null;
    }
    // An explicit account initialization is also the retry boundary after a rules update.
    blockedSocialOutboxUids.delete(uid);
    context = { fs, db, uid };
    if (accountChanged || (celebrationListeners.size && !celebrationUnsubscribe))
        watchCelebrations(context);
    if (!onlineListenerAdded && typeof window !== 'undefined') {
        onlineListenerAdded = true;
        window.addEventListener('online', () => void flushAchievementOutbox());
        window.addEventListener('online', () => void flushSocialAchievementEvidence());
        window.addEventListener('focus', () => void flushSocialAchievementEvidence());
    }
    void flushAchievementOutbox();
    void flushSocialAchievementEvidence();
}
/** Drains only the signed-in account's bounded social evidence inbox. */
export function flushSocialAchievementEvidence() {
    const ctx = context;
    if (!ctx || (typeof navigator !== 'undefined' && !navigator.onLine))
        return Promise.resolve();
    const existing = socialEvidencePromises.get(ctx.uid);
    if (existing)
        return existing;
    const promise = (async () => {
        await flushSocialAchievementOutbox(ctx);
        if (context?.uid !== ctx.uid)
            return;
        const inbox = ctx.fs.collection(ctx.db, 'apps', 'playprint', 'socialAchievementInboxes', ctx.uid, 'events');
        const page = await ctx.fs.getDocsFromServer(ctx.fs.query(inbox, ctx.fs.orderBy('createdAt', 'asc'), ctx.fs.limit(200)));
        const groups = new Map();
        for (const document of page.docs) {
            const row = document.data();
            if (typeof row.postId !== 'string' || typeof row.postType !== 'string')
                continue;
            const key = `${row.postType}\u0000${row.postId}`;
            const group = groups.get(key) || { postId: row.postId, postType: row.postType, documents: [] };
            group.documents.push(document);
            groups.set(key, group);
        }
        // A small post budget bounds work on startup; unprocessed evidence remains in the inbox.
        for (const group of [...groups.values()].slice(0, 5)) {
            if (context?.uid !== ctx.uid)
                return;
            try {
                const notices = [];
                const status = group.postType === 'status';
                for (const document of group.documents) {
                    const row = document.data();
                    if (row.recipientUid !== ctx.uid || typeof row.actorUid !== 'string' || !row.actorUid)
                        continue;
                    const timestamp = row.createdAt && typeof row.createdAt.toMillis === 'function' ? row.createdAt.toMillis() : 0;
                    if (!timestamp)
                        continue;
                    let signals = [];
                    if (row.kind === 'reaction' && typeof row.reaction === 'string') {
                        signals = incomingReactionSignals(ctx.uid, row.postId, row.postType, [{ actorId: row.actorUid, reaction: row.reaction }], timestamp);
                    }
                    else if (row.kind === 'comment' && typeof row.commentId === 'string' && typeof row.text === 'string' &&
                        (row.collectionName === 'comments' || row.collectionName === 'commentReplies')) {
                        signals = incomingCommentSignals(ctx.uid, row.postId, [{
                                id: `${row.collectionName}:${row.commentId}`, authorId: row.actorUid, text: row.text,
                            }], timestamp);
                    }
                    if ((row.postType === 'review' || status) && row.actorUid !== ctx.uid &&
                        ((row.kind === 'reaction' && typeof row.reaction === 'string' && row.reaction) ||
                            (row.kind === 'comment' && typeof row.commentId === 'string' && typeof row.text === 'string' &&
                                (row.collectionName === 'comments' || row.collectionName === 'commentReplies')))) {
                        notices.push({ id: (status ? 'status-event:' : 'review-event:') + document.id, kind: row.kind,
                            from: status ? '' : row.actorUid, time: timestamp, postId: group.postId,
                            ...(status ? { postType: 'status' } : {}),
                            ...(row.kind === 'reaction' && row.reaction === 'like' ? { like: true } : {}) });
                    }
                    for (const signal of signals)
                        await commitSignal(ctx, signal);
                }
                // Threshold evidence comes from one current bounded snapshot of this post, never inbox history.
                const thresholdSignals = [];
                const post = ctx.fs.doc(ctx.db, 'apps', 'playprint', 'activity', group.postId);
                const hasReactionEvents = group.documents.some(document => document.data().kind === 'reaction');
                const hasCommentEvents = group.documents.some(document => document.data().kind === 'comment');
                try {
                    if (hasReactionEvents) {
                        const reactionRows = await ctx.fs.getDocsFromServer(ctx.fs.query(ctx.fs.collection(post, 'reactions'), ctx.fs.orderBy('createdAt', 'desc'), ctx.fs.limit(100)));
                        thresholdSignals.push(...incomingReactionSignals(ctx.uid, group.postId, group.postType, reactionRows.docs.map(row => ({ actorId: row.id, reaction: row.data().reaction })), Date.now()).filter(signal => signal.unlock));
                    }
                    if (hasCommentEvents) {
                        const commentRows = await Promise.all(['comments', 'commentReplies'].map(name => ctx.fs.getDocsFromServer(ctx.fs.query(ctx.fs.collection(post, name), ctx.fs.orderBy('createdAt', 'desc'), ctx.fs.limit(50)))));
                        thresholdSignals.push(...incomingCommentSignals(ctx.uid, group.postId, commentRows.flatMap((snapshot, index) => snapshot.docs.map(row => ({
                            id: `${index ? 'commentReplies' : 'comments'}:${row.id}`,
                            authorId: row.data().authorId,
                            text: row.data().text,
                            deleted: row.data().deleted === true,
                        }))), Date.now()).filter(signal => signal.unlock));
                    }
                }
                catch (error) {
                    // A verified historical receipt remains eligible for its existing base
                    // progress. Revoked or deleted status access cannot prove thresholds
                    // or generate a new notice, and must not stall remaining inbox rows.
                    if (!status || errorCode(error) !== 'permission-denied')
                        throw error;
                    thresholdSignals.length = 0;
                    notices.length = 0;
                }
                for (const signal of thresholdSignals)
                    await commitSignal(ctx, signal);
                // The authenticated inbox proves the original interaction; only the current
                // exact owner-readable copy proves that the status is still explicitly shared.
                if (status && notices.length && !await readOwnedSharedStatus(ctx.fs, ctx.db, ctx.uid, group.postId))
                    notices.length = 0;
                if (context?.uid !== ctx.uid)
                    return;
                // Reuse the bounded inbox; retain only notification metadata locally.
                saveReceivedNotifications(ctx.uid, notices);
                for (const document of group.documents)
                    await ctx.fs.deleteDoc(document.ref);
            }
            catch {
                return;
            }
        }
    })().catch(error => {
        console.warn('Social achievement inbox sync', errorCode(error) || 'unavailable');
    }).finally(() => { socialEvidencePromises.delete(ctx.uid); });
    socialEvidencePromises.set(ctx.uid, promise);
    return promise;
}
export async function recordAchievementActivity(signal) {
    if (!isSignal(signal))
        return false;
    const ctx = context;
    if (!ctx)
        return false;
    const pending = outbox(ctx.uid);
    if (!pending.some(item => item.id === signal.id)) {
        pending.push(signal);
        storeOutbox(pending, ctx.uid);
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine)
        return false;
    try {
        await commitSignal(ctx, signal);
        storeOutbox(outbox(ctx.uid).filter(item => item.id !== signal.id), ctx.uid);
        return true;
    }
    catch (error) {
        console.warn('Achievement sync', errorCode(error) || 'unavailable');
        return false;
    }
}
async function commitSignal(ctx, signal) {
    const summary = stateRef(ctx);
    const marker = eventRef(ctx, signal.id);
    const celebrationKey = signal.groupId || `${signal.id}:unlock-group`;
    const celebrationId = safeDocumentId(celebrationKey);
    const celebrationRef = ctx.fs.doc(summary, 'celebrations', celebrationId);
    const sharedSection = sharedSectionRef(ctx);
    let committedState = null;
    await ctx.fs.runTransaction(ctx.db, async (transaction) => {
        const [processed, saved, shared] = await Promise.all([
            transaction.get(marker), transaction.get(summary), transaction.get(sharedSection),
        ]);
        if (processed.exists())
            return;
        const current = saved.exists() ? saved.data() : emptyAchievementState();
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
    if (committedState)
        cacheState(ctx, committedState);
}
export function flushAchievementOutbox() {
    const ctx = context;
    if (!ctx || (typeof navigator !== 'undefined' && !navigator.onLine))
        return Promise.resolve();
    const existing = flushPromises.get(ctx.uid);
    if (existing)
        return existing;
    const promise = (async () => {
        const initial = outbox(ctx.uid);
        for (const signal of initial) {
            if (context?.uid !== ctx.uid)
                return;
            try {
                await commitSignal(ctx, signal);
                storeOutbox(outbox(ctx.uid).filter(item => item.id !== signal.id), ctx.uid);
            }
            catch {
                return;
            }
        }
    })().finally(() => { flushPromises.delete(ctx.uid); });
    flushPromises.set(ctx.uid, promise);
    return promise;
}
export function getCachedAchievementState() {
    return cachedState;
}
export function isAchievementStateCacheFresh(maxAgeMs = 30000) {
    return !!cachedState && Date.now() - cachedAt < Math.max(0, maxAgeMs);
}
export function subscribeAchievementState(listener) {
    stateListeners.add(listener);
    return () => stateListeners.delete(listener);
}
/** A single account-scoped Firestore listener feeds durable, unacknowledged celebration records. */
export function subscribeAchievementCelebrations(listener) {
    celebrationListeners.add(listener);
    if (context && !celebrationUnsubscribe)
        watchCelebrations(context);
    return () => {
        celebrationListeners.delete(listener);
        if (!celebrationListeners.size) {
            celebrationUnsubscribe?.();
            celebrationUnsubscribe = null;
        }
    };
}
export async function readAchievementState(maxAgeMs = 30000) {
    const ctx = context;
    if (!ctx)
        return null;
    if (cachedState && Date.now() - cachedAt < Math.max(0, maxAgeMs))
        return cachedState;
    if (readPromise)
        return readPromise;
    readPromise = ctx.fs.getDocFromServer(stateRef(ctx)).then(snapshot => {
        const state = snapshot.exists() ? snapshot.data() : emptyAchievementState();
        cacheState(ctx, state);
        return state;
    }).finally(() => { readPromise = null; });
    return readPromise;
}
export async function readUnacknowledgedAchievementCelebrations(limit = 100) {
    const ctx = context;
    if (!ctx)
        return [];
    const celebrations = ctx.fs.collection(stateRef(ctx), 'celebrations');
    const snapshot = await ctx.fs.getDocsFromServer(ctx.fs.query(celebrations, ctx.fs.where('acknowledgedAt', '==', null), ctx.fs.limit(Math.max(1, Math.min(200, Math.floor(limit))))));
    return snapshot.docs.map(document => document.data());
}
export async function acknowledgeAchievementCelebration(id) {
    const ctx = context;
    if (!ctx || !id)
        return false;
    const summary = stateRef(ctx);
    const ref = ctx.fs.doc(summary, 'celebrations', safeDocumentId(id));
    return ctx.fs.runTransaction(ctx.db, async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists() || snapshot.data().acknowledgedAt)
            return false;
        transaction.update(ref, { acknowledgedAt: ctx.fs.serverTimestamp(), claimedBy: null, claimUntil: null });
        return true;
    });
}
/** Claims playback across devices without changing ownership or the reward ledger. */
export async function claimAchievementCelebration(id, claimant, now = Date.now(), leaseMs = 10 * 60 * 1000) {
    const ctx = context;
    if (!ctx || !id || !claimant)
        return false;
    const ref = ctx.fs.doc(stateRef(ctx), 'celebrations', safeDocumentId(id));
    return ctx.fs.runTransaction(ctx.db, async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists())
            return false;
        const record = snapshot.data();
        if (record.acknowledgedAt)
            return false;
        const claimUntil = Number(record.claimUntil || 0);
        if (record.claimedBy && record.claimedBy !== claimant && claimUntil > now)
            return false;
        transaction.update(ref, { claimedBy: claimant, claimUntil: now + leaseMs });
        return true;
    });
}
export async function updateAchievementMigration(migration, expectedUid) {
    const ctx = context;
    if (!ctx || (expectedUid && ctx.uid !== expectedUid))
        return false;
    const summary = stateRef(ctx);
    let updatedState = emptyAchievementState();
    const sharedSection = sharedSectionRef(ctx);
    await ctx.fs.runTransaction(ctx.db, async (transaction) => {
        const [snapshot, shared] = await Promise.all([transaction.get(summary), transaction.get(sharedSection)]);
        const state = snapshot.exists() ? snapshot.data() : emptyAchievementState();
        updatedState = { ...state, migration: { ...migration } };
        if (JSON.stringify(state.migration) !== JSON.stringify(migration))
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
export async function runAchievementMigration(buildSignals) {
    const ctx = context;
    if (!ctx || (typeof navigator !== 'undefined' && !navigator.onLine))
        return false;
    const current = await readAchievementState();
    if (context?.uid !== ctx.uid)
        return false;
    if (current?.migration?.version === 3 && current.migration.status === 'complete')
        return updateAchievementMigration(current.migration, ctx.uid);
    const eligibleSignals = buildSignals().map(signal => ({
        ...signal,
        progress: Object.fromEntries(Object.entries(signal.progress || {}).filter(([key]) => {
            const definition = achievementsByProgressKey.get(key);
            return definition && definition.retroactiveSupport !== 'unsupported' && definition.retroactiveSupport !== 'pending';
        })),
        unlock: (signal.unlock || []).filter(id => {
            const definition = achievementsById.get(id);
            return definition && definition.retroactiveSupport !== 'unsupported' && definition.retroactiveSupport !== 'pending';
        }),
    })).filter(signal => Object.keys(signal.progress || {}).length || signal.unlock?.length || signal.baseRewards || signal.uniqueDimensions || signal.metadataGroup);
    const dimensions = {
        genres: [...new Set(eligibleSignals.flatMap(signal => signal.uniqueDimensions?.genres || []))].sort(),
        platforms: [...new Set(eligibleSignals.flatMap(signal => signal.uniqueDimensions?.platforms || []))].sort(),
        decades: [...new Set(eligibleSignals.flatMap(signal => signal.uniqueDimensions?.decades || []))].sort((a, b) => a - b),
        releaseYears: [...new Set(eligibleSignals.flatMap(signal => signal.uniqueDimensions?.releaseYears || []))].sort((a, b) => a - b),
        releaseDates: [...new Set(eligibleSignals.flatMap(signal => signal.uniqueDimensions?.releaseDates || []))].sort(),
    };
    const dimensionsSignal = {
        id: 'metadata-dimensions:retroactive:v3',
        occurredAt: eligibleSignals.reduce((time, signal) => Math.min(time, signal.occurredAt), Date.now()),
        retroactive: true,
        groupId: 'retroactive:migration:v3',
        uniqueDimensions: dimensions,
    };
    const ordered = [...eligibleSignals, dimensionsSignal]
        .map(signal => ({ ...signal, retroactive: true, groupId: 'retroactive:migration:v3' }))
        .sort((left, right) => left.occurredAt - right.occurredAt ||
        (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
    const sourceHash = await migrationSourceHash(ordered);
    let cursor = current?.migration?.version === 3 && current.migration.sourceHash === sourceHash
        ? current.migration.cursor || '' : '';
    if (!await updateAchievementMigration({ version: 3, status: 'running', source: 'account-activity', sourceHash, cursor }, ctx.uid))
        return false;
    const cursorIndex = cursor ? ordered.findIndex(signal => signal.id === cursor) : -1;
    const pending = cursorIndex >= 0 ? ordered.slice(cursorIndex + 1) : ordered;
    for (let index = 0; index < pending.length; index += 1) {
        if (context?.uid !== ctx.uid)
            return false;
        const signal = pending[index];
        if (!await recordAchievementActivity(signal))
            return false;
        cursor = signal.id;
        if ((index + 1) % 20 === 0) {
            if (!await updateAchievementMigration({ version: 3, status: 'running', source: 'account-activity', sourceHash, cursor }, ctx.uid))
                return false;
        }
    }
    if (!await updateAchievementMigration({
        version: 3,
        status: 'complete',
        source: 'account-activity',
        sourceHash,
        cursor: pending.at(-1)?.id || cursor,
        completedAt: Date.now(),
    }, ctx.uid))
        return false;
    return true;
}
async function migrationSourceHash(signals) {
    const source = JSON.stringify(signals.map(signal => ({
        id: signal.id,
        progress: signal.progress || {},
        unlock: signal.unlock || [],
        baseRewards: signal.baseRewards || 0,
        uniqueDimensions: signal.uniqueDimensions || {},
        metadataGroup: signal.metadataGroup || null,
        details: signal.details || {},
    })));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
    return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
}

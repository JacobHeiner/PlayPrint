import { journalBookmarksKey, journalBookmarkBytes, mergeJournalBookmarks } from '../domain/journal-bookmarks.js';
import { createForegroundSyncGate } from '../state/foreground-sync.js';
import { journalPinOverridesKey, mergeJournalPinOverrides } from '../domain/journal-pins.js';
import { mergeActivityHistory } from '../domain/status-history.js';
import { mergePlayPlatformPreferences, playPlatformPreferencesKey } from './play-platform-preferences.js';
import { backlogKey, collectionSections, visibilitySections, profileSections, syncProfileSection } from './profile-sections.js';
import { IGDB_CATALOG_KEY, mergeCatalogPreferences } from '../domain/game-metadata.js';
import { catalogCanonicalId, gameKey, pp660Restore } from './catalog.js';
import { errorCode } from './firebase-types.js';
import { favoritesKey } from './preferences.js';
import { auth } from './auth.js';
import { activitySectionRef, activityVisibilityAvailable } from './activity-visibility.js';
import { clearPrimaryForActivity } from './primary-game-state.js';
import { activityStatusId, deletedKey, deletedStatusKey, eventsKey, invalidateActivityReceipts, omitDeletedActivityStatuses, receiptKey, reviewsKey, savedActivityStatusId, syncedPlayingGuards } from './activity-sync.js';
import { pp652Schedule, refreshOwnStatusDeletions } from './community-feed.js';
import { achievementPreferenceKeys, achievementSignalsForPreferenceChange, achievementTimedEligibilitySignals } from '../domain/achievement-activity.js';
import { initializeAchievementStore, recordAchievementActivity, recordLegacyAchievementAward, runAchievementMigration } from './achievement-store.js';
import { isAchievementMigrationDataRestored } from '../domain/achievement-migration.js';
let pp680Keys;
let pp680Base;
let pp680Pending;
let pp680Busy;
let pp680Timers;
let pp680Listeners;
let pp680FS;
let pp680DB;
let pp680Uid;
let pp680RestoredUid = '';
let pp680OnlineListenerAdded = false;
const shouldRefreshProjections = createForegroundSyncGate();
let pp680CatalogUnsubscribe = null;
let pp680StatusDeletionsUnsubscribe = null;
const pp680RestorationBase = new Map();
const activityKeys = new Set([deletedKey, deletedStatusKey, reviewsKey, eventsKey]);
const joinedIdPreferences = new Set(['playprint.seenTips', deletedKey, deletedStatusKey]);
const sharingDenied = new Set();
const denied = new Map();
const failed = new Set();
const transient = new Set();
function pp680Notify(k) {
    const state = (!navigator.onLine || transient.has(k)) && pp680Pending.has(k)
        ? 'offline'
        : (denied.has(k) || failed.has(k) || (!pp680FS && pp680Pending.has(k)))
            ? 'error'
            : pp680Pending.has(k) || pp680Busy.has(k)
                ? 'saving'
                : 'saved';
    pp680Listeners.get(k)?.forEach((listener) => listener(state));
}
export function pp680SyncStatus(k) {
    if (!pp680Pending?.has(k) && !pp680Busy?.has(k))
        return 'saved';
    if (!navigator.onLine || transient.has(k))
        return 'offline';
    if (denied.has(k) || failed.has(k) || !pp680FS)
        return 'error';
    return 'saving';
}
export function pp680Subscribe(k, listener) {
    const listeners = pp680Listeners.get(k) || new Set();
    listeners.add(listener);
    pp680Listeners.set(k, listeners);
    listener(pp680SyncStatus(k));
    return () => {
        listeners.delete(listener);
        if (!listeners.size)
            pp680Listeners.delete(k);
    };
}
function pp680Local(k) {
    return 'playprint.account.playprint-4fae8.' + pp680Uid + '.' + k;
}
function pp680Ref(k) {
    return pp680FS.doc(pp680DB, 'apps', 'playprint', 'users', pp680Uid, 'preferences', k);
}
function pp680Backup(k, v) {
    if (v !== null)
        localStorage.setItem(pp680Local(k) + '.backup.' + Date.now(), v);
}
function pp680MergeTierLists(baseRaw, localRaw, remoteRaw) {
    const parse = (raw) => {
        try {
            const value = JSON.parse(raw || '[]');
            return Array.isArray(value) ? value.filter((item) => !!item && typeof item.id === 'string') : [];
        }
        catch {
            return [];
        }
    };
    const base = new Map(parse(baseRaw).map(item => [item.id, item]));
    const local = new Map(parse(localRaw).map(item => [item.id, item]));
    const remote = new Map(parse(remoteRaw).map(item => [item.id, item]));
    const result = new Map(remote);
    const ids = new Set([...base.keys(), ...local.keys(), ...remote.keys()]);
    for (const id of ids) {
        const b = base.get(id), l = local.get(id), r = remote.get(id);
        const localChanged = JSON.stringify(l) !== JSON.stringify(b);
        const remoteChanged = JSON.stringify(r) !== JSON.stringify(b);
        if (!localChanged)
            continue;
        if (!remoteChanged) {
            if (l)
                result.set(id, l);
            else
                result.delete(id);
        }
        else if (JSON.stringify(l) !== JSON.stringify(r) && l) {
            const recovered = JSON.parse(JSON.stringify(l));
            recovered.id = `${id}-recovered-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
            recovered.name = `${recovered.name || 'Untitled Tier List'} (Recovered Copy)`;
            result.set(recovered.id, recovered);
        }
    }
    return JSON.stringify([...result.values()]);
}
function pp680MergeBacklogHistory(leftRaw, rightRaw) {
    const parse = (raw) => {
        try {
            const value = JSON.parse(raw || '[]');
            return Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string') : [];
        }
        catch {
            return [];
        }
    };
    const merged = new Map();
    for (const row of [...parse(leftRaw), ...parse(rightRaw)]) {
        const old = merged.get(row.id);
        merged.set(row.id, old ? { ...old, ...row, removedAt: Math.max(old.removedAt || 0, row.removedAt || 0) || undefined } : row);
    }
    return JSON.stringify([...merged.values()].sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id)));
}
function pp680MergeStatusHistory(leftRaw, rightRaw) {
    const parse = (raw) => {
        try {
            const value = JSON.parse(raw || '[]');
            return Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string') : [];
        }
        catch {
            return [];
        }
    };
    const merged = new Map();
    for (const row of [...parse(leftRaw), ...parse(rightRaw)])
        if (!merged.has(row.id))
            merged.set(row.id, row);
    return JSON.stringify([...merged.values()].sort((a, b) => (a.time || 0) - (b.time || 0) || a.id.localeCompare(b.id)));
}
export async function pp680Prepare(u, signal) {
    if (!u || signal?.aborted)
        return;
    if (pp680Uid !== u.uid) {
        pp680RestoredUid = '';
        pp680Base?.clear();
        pp680Pending?.clear();
        pp680RestorationBase.clear();
    }
    pp680Uid = u.uid;
    try {
        const firestore = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
        if (signal?.aborted || auth.currentUser?.uid !== u.uid || pp680Uid !== u.uid)
            return;
        pp680FS = firestore;
        pp680DB = pp680FS.getFirestore(auth.app);
        const snap = await pp680FS.getDocsFromServer(pp680FS.collection(pp680DB, 'apps', 'playprint', 'users', u.uid, 'preferences'));
        if (signal?.aborted || auth.currentUser?.uid !== u.uid || pp680Uid !== u.uid)
            return;
        pp680RestorationBase.clear();
        for (const k of pp680Keys)
            pp680RestorationBase.set(k, localStorage.getItem(pp680Local(k) + '.syncBase'));
        const remote = new Map(snap.docs.map((d) => [d.id, d.data().value]));
        for (const k of pp680Keys) {
            const local = localStorage.getItem(pp680Local(k)), base = localStorage.getItem(pp680Local(k) + '.syncBase');
            if (remote.has(k)) {
                const v = remote.get(k);
                if (typeof v !== 'string')
                    continue;
                pp680Base.set(k, v);
                if (k === journalBookmarksKey) {
                    const merged = mergeJournalBookmarks(v, local);
                    localStorage.setItem(pp680Local(k), merged);
                    localStorage.setItem(pp680Local(k) + '.syncBase', v);
                    if (merged !== v)
                        pp680Pending.set(k, merged);
                    continue;
                }
                if (k === 'playprint.backlogHistory.v1' || k === 'playprint.achievementStatusHistory.v1') {
                    const merged = k === 'playprint.backlogHistory.v1' ? pp680MergeBacklogHistory(v, local) : pp680MergeStatusHistory(v, local);
                    localStorage.setItem(pp680Local(k), merged);
                    localStorage.setItem(pp680Local(k) + '.syncBase', v);
                    if (merged !== v)
                        pp680Pending.set(k, merged);
                    continue;
                }
                if (joinedIdPreferences.has(k) || k === IGDB_CATALOG_KEY || k === playPlatformPreferencesKey || k === journalPinOverridesKey) {
                    const merged = k === IGDB_CATALOG_KEY ? mergeCatalogPreferences(v, local) : k === playPlatformPreferencesKey
                        ? mergePlayPlatformPreferences(v, local) : pp681Merge(v, local);
                    localStorage.setItem(pp680Local(k), merged);
                    localStorage.setItem(pp680Local(k) + '.syncBase', v);
                    if (merged !== v)
                        pp680Pending.set(k, merged);
                    continue;
                }
                if (k === eventsKey && local !== null && local !== v && local !== base) {
                    const deleted = new Set(JSON.parse(pp681Merge(remote.get(deletedStatusKey) ?? null, localStorage.getItem(pp680Local(deletedStatusKey)))));
                    const id = (row) => savedActivityStatusId(row, gameKey);
                    const eligible = (raw) => omitDeletedActivityStatuses(raw, deleted, id);
                    const merged = mergeActivityHistory(eligible(base), eligible(local), eligible(v), id);
                    localStorage.setItem(pp680Local(k), merged);
                    localStorage.setItem(pp680Local(k) + '.syncBase', v);
                    if (merged !== v)
                        pp680Pending.set(k, merged);
                    continue;
                }
                if (local !== null && local !== v && local !== base) {
                    pp680Backup(k, local);
                    if (k === 'playprint.tierlists.v6' || k === 'playprint.tierDrafts') {
                        const merged = pp680MergeTierLists(base, local, v);
                        localStorage.setItem(pp680Local(k), merged);
                        if (merged !== v)
                            pp680Pending.set(k, merged);
                        localStorage.setItem(pp680Local(k) + '.syncBase', v);
                        continue;
                    }
                    if (base === v) {
                        pp680Pending.set(k, local);
                        continue;
                    }
                    alert('PlayPrint found different saved data for ' +
                        k +
                        '. Your local copy has been backed up. Cloud data will be used.');
                }
                if (k === reviewsKey || k === eventsKey)
                    clearActivityReceipts(k, local, v);
                localStorage.setItem(pp680Local(k), v);
                localStorage.setItem(pp680Local(k) + '.syncBase', v);
            }
            else {
                pp680Base.set(k, null);
                if (local !== null)
                    pp680Pending.set(k, local);
            }
        }
        for (const k of pp680Pending.keys())
            pp680Flush(k);
        pp680RestoredUid = u.uid;
    }
    catch (error) {
        if (signal?.aborted || auth.currentUser?.uid !== u.uid || pp680Uid !== u.uid)
            return;
        console.warn('Account sync startup', errorCode(error));
        // The last confirmed value still guards every pending write after reconnect.
        for (const key of pp680Keys) {
            const local = localStorage.getItem(pp680Local(key));
            const base = localStorage.getItem(pp680Local(key) + '.syncBase');
            pp680Base.set(key, base);
            if (local !== null && local !== base)
                pp680Pending.set(key, local);
        }
    }
    if (!pp680FS || !pp680DB) {
        alert('Cloud storage unavailable. Local data is preserved. Reopen PlayPrint when connected.');
        return;
    }
    initializeAchievementStore(pp680FS, pp680DB, u.uid);
    if (pp680RestoredUid === u.uid) {
        void pp680RunAchievementMigration();
    }
    shouldRefreshProjections(u.uid, performance.now(), true);
    visibilitySections.forEach(updateSharedSection);
    if (!pp680OnlineListenerAdded) {
        pp680OnlineListenerAdded = true;
        const retryOrResume = (reconnect = false) => {
            if (!navigator.onLine || !auth.currentUser || auth.currentUser.uid !== pp680Uid)
                return;
            if (pp680RestoredUid !== auth.currentUser.uid) {
                void pp680Prepare(auth.currentUser);
                return;
            }
            // An explicit write still publishes immediately after commit. Reconnect
            // always checks every projection, even right after a passive wake.
            if (shouldRefreshProjections(auth.currentUser.uid, performance.now(), reconnect))
                visibilitySections.forEach(updateSharedSection);
            for (const key of pp680Pending.keys())
                void pp680Flush(key);
            void pp680RunAchievementMigration();
        };
        window.addEventListener('online', () => retryOrResume(true));
        window.addEventListener('focus', () => retryOrResume());
        document.addEventListener('visibilitychange', () => { if (!document.hidden)
            retryOrResume(); });
    }
    pp680CatalogUnsubscribe?.();
    pp680StatusDeletionsUnsubscribe?.();
    pp680StatusDeletionsUnsubscribe = pp680FS.onSnapshot(pp680Ref(deletedStatusKey), snap => {
        if (pp680Uid !== u.uid || auth.currentUser?.uid !== u.uid)
            return;
        const remote = snap.data()?.value;
        if (typeof remote !== 'string')
            return;
        const key = pp680Local(deletedStatusKey);
        const local = localStorage.getItem(key);
        const merged = pp681Merge(local, remote);
        if (local === merged)
            return;
        localStorage.setItem(key, merged);
        const known = new Set(JSON.parse(pp681Merge(null, local)));
        const added = JSON.parse(merged).filter(id => !known.has(id));
        refreshOwnStatusDeletions(u.uid, added);
        pp652Schedule();
    }, error => console.warn('Status deletion sync', errorCode(error)));
    pp680CatalogUnsubscribe = pp680FS.onSnapshot(pp680Ref(IGDB_CATALOG_KEY), snap => {
        const value = snap.data()?.value;
        if (typeof value !== 'string')
            return;
        const key = pp680Local(IGDB_CATALOG_KEY);
        const local = localStorage.getItem(key);
        const merged = mergeCatalogPreferences(local, value);
        if (merged === local)
            return;
        localStorage.setItem(key, merged);
        pp660Restore();
        if (pp680RestoredUid === pp680Uid && auth.currentUser?.uid === pp680Uid) {
            const preferences = Object.fromEntries([...achievementPreferenceKeys].map(preferenceKey => [preferenceKey, localStorage.getItem(pp680Local(preferenceKey))]));
            for (const signal of achievementSignalsForPreferenceChange(IGDB_CATALOG_KEY, local, merged, preferences))
                void recordAchievementActivity(signal);
        }
    }, error => console.warn('Catalog sync subscription', errorCode(error)));
}
const achievementMigrationPromises = new Map();
function pp680RunAchievementMigration() {
    if (!isAchievementMigrationDataRestored(pp680RestoredUid, pp680Uid) || auth.currentUser?.uid !== pp680Uid)
        return Promise.resolve(false);
    const uid = pp680Uid;
    if ([...achievementPreferenceKeys].some(key => pp680Pending.has(key) || pp680Busy.has(key)))
        return Promise.resolve(false);
    const existing = achievementMigrationPromises.get(uid);
    if (existing)
        return existing;
    const promise = (async () => {
        const migrated = await runAchievementMigration(() => {
            if (pp680Uid !== uid || pp680RestoredUid !== uid || auth.currentUser?.uid !== uid)
                throw new Error('Achievement migration account changed');
            const preferences = Object.fromEntries([...achievementPreferenceKeys].map(key => [key, localStorage.getItem(pp680Local(key))]));
            return [...achievementPreferenceKeys].flatMap(key => achievementSignalsForPreferenceChange(key, null, preferences[key], preferences));
        });
        if (!migrated || pp680Uid !== uid || pp680RestoredUid !== uid || auth.currentUser?.uid !== uid)
            return false;
        const preferences = Object.fromEntries([...achievementPreferenceKeys].map(key => [key, localStorage.getItem(pp680Local(key))]));
        for (const key of achievementPreferenceKeys) {
            if (pp680Uid !== uid || auth.currentUser?.uid !== uid)
                return false;
            const before = pp680RestorationBase.get(key);
            const after = preferences[key];
            if (before === after)
                continue;
            for (const signal of achievementSignalsForPreferenceChange(key, before, after, preferences))
                await recordAchievementActivity(signal);
        }
        const timedPreferences = Object.fromEntries([...achievementPreferenceKeys].map(key => [key, localStorage.getItem(pp680Local(key))]));
        for (const signal of achievementTimedEligibilitySignals(timedPreferences))
            await recordAchievementActivity(signal);
        // Legacy ownership is evaluated only after successful account restoration.
        // The release gate still hides genuine celebration playback and interfaces;
        // the development tester never calls this account-owned award path.
        const account = auth.currentUser;
        if (account?.uid === uid && !account.isAnonymous) {
            const registeredAt = Date.parse(account.metadata.creationTime || '');
            if (Number.isFinite(registeredAt) && registeredAt > 0) {
                for (const id of ['achievement-63', 'achievement-64']) {
                    if (pp680Uid !== uid || pp680RestoredUid !== uid || auth.currentUser?.uid !== uid)
                        return false;
                    await recordLegacyAchievementAward(id, registeredAt);
                }
            }
        }
        pp680RestorationBase.clear();
        return true;
    })().catch(error => {
        console.warn('Achievement migration', errorCode(error) || 'unavailable');
        return false;
    }).finally(() => { achievementMigrationPromises.delete(uid); });
    achievementMigrationPromises.set(uid, promise);
    return promise;
}
function pp681Merge(a, b) {
    const parse = (v) => {
        try {
            const x = JSON.parse(v);
            return Array.isArray(x) ? x.filter((y) => typeof y === 'string') : [];
        }
        catch {
            return [];
        }
    };
    return JSON.stringify([...new Set([...parse(a), ...parse(b)])]);
}
async function pp680Flush(k) {
    if (!pp680Base.has(k) || pp680Busy.has(k) || !pp680Pending.has(k) ||
        !navigator.onLine || auth.currentUser?.uid !== pp680Uid || denied.get(k) === pp680Pending.get(k))
        return;
    pp680Busy.add(k);
    failed.delete(k);
    transient.delete(k);
    pp680Notify(k);
    let v = pp680Pending.get(k);
    const syncUid = pp680Uid;
    const requested = v, base = pp680Base.get(k);
    try {
        if (new TextEncoder().encode(v).length > 850000)
            throw Error('Data exceeds cloud document size');
        const activitySettings = k === eventsKey && await activityVisibilityAvailable(pp680FS, pp680DB)
            ? activitySectionRef(pp680FS, pp680DB, syncUid, 'activity') : undefined;
        if (pp680Uid !== syncUid || auth.currentUser?.uid !== syncUid)
            return;
        await pp680FS.runTransaction(pp680DB, async (t) => {
            if (pp680Uid !== syncUid || auth.currentUser?.uid !== syncUid)
                throw Error('Account changed');
            const ref = pp680Ref(k), d = await t.get(ref), current = d.exists() ? d.data().value : null;
            if (k === IGDB_CATALOG_KEY)
                v = mergeCatalogPreferences(current, requested);
            else if (k === playPlatformPreferencesKey)
                v = mergePlayPlatformPreferences(current, requested);
            else if (k === journalBookmarksKey) {
                v = mergeJournalBookmarks(current, requested);
                if (new TextEncoder().encode(v).length > journalBookmarkBytes)
                    throw Error('Journal bookmarks exceed storage limit');
            }
            else if (k === journalPinOverridesKey)
                v = mergeJournalPinOverrides(current, requested);
            else if (joinedIdPreferences.has(k))
                v = pp681Merge(current, requested);
            else if (k === 'playprint.backlogHistory.v1')
                v = pp680MergeBacklogHistory(current, requested);
            else if (k === 'playprint.achievementStatusHistory.v1')
                v = pp680MergeStatusHistory(current, requested);
            else if (k === 'playprint.tierlists.v6' || k === 'playprint.tierDrafts')
                v = pp680MergeTierLists(base || null, requested, current);
            else if (k === eventsKey) {
                const tombstones = await t.get(pp680Ref(deletedStatusKey));
                const ids = new Set(JSON.parse(pp681Merge(null, tombstones.data()?.value ?? null)));
                const withoutDeleted = (value) => omitDeletedActivityStatuses(value, ids, entry => savedActivityStatusId(entry, gameKey));
                v = withoutDeleted(requested);
                const live = withoutDeleted(current), baseLive = withoutDeleted(base ?? null);
                if (live !== baseLive && live !== v) {
                    v = mergeActivityHistory(baseLive, v, live, row => savedActivityStatusId(row, gameKey));
                }
                if (activitySettings && v !== current) {
                    const settings = (await t.get(activitySettings)).data();
                    const guards = syncedPlayingGuards(settings?.content?.supersededPlayingIds, current, ids, row => savedActivityStatusId(row, gameKey), catalogCanonicalId);
                    clearPrimaryForActivity(t, activitySettings, settings, v, ids, activityStatusId, gameKey, guards);
                }
            }
            else if (current !== base && current !== v)
                throw Error('Cloud conflict');
            if (k === IGDB_CATALOG_KEY && new TextEncoder().encode(v).length > 850000)
                throw Error('Catalog exceeds cloud document size');
            if (current !== v)
                t.set(ref, { value: v, updatedAt: pp680FS.serverTimestamp() });
        });
        if (pp680Uid !== syncUid || auth.currentUser?.uid !== syncUid)
            return;
        pp680Base.set(k, v);
        localStorage.setItem(pp680Local(k) + '.syncBase', v);
        if (pp680Pending.get(k) === requested) {
            pp680Pending.delete(k);
            if (joinedIdPreferences.has(k) || k === journalBookmarksKey || k === playPlatformPreferencesKey || k === journalPinOverridesKey || (k === eventsKey && v !== requested) ||
                k === 'playprint.tierlists.v6' || k === 'playprint.tierDrafts' || k === 'playprint.backlogHistory.v1' || k === 'playprint.achievementStatusHistory.v1')
                localStorage.setItem(pp680Local(k), v);
        }
    }
    catch (e) {
        if (pp680Uid !== syncUid || auth.currentUser?.uid !== syncUid)
            return;
        const code = errorCode(e);
        console.warn('Account sync', k, code || (e instanceof Error ? e.message : 'unknown'));
        if (code === 'permission-denied')
            denied.set(k, requested);
        if (!navigator.onLine || ['unavailable', 'deadline-exceeded', 'aborted'].includes(code || '')) {
            transient.add(k);
            pp680Notify(k);
            window.setTimeout(() => {
                if (navigator.onLine && pp680Pending.has(k)) {
                    transient.delete(k);
                    void pp680Flush(k);
                }
            }, 4000);
            return;
        }
        if (k === IGDB_CATALOG_KEY)
            return;
        failed.add(k);
        pp680Backup(k, v);
        pp680Notify(k);
        alert(k === journalBookmarksKey
            ? 'Your Journal bookmarks are saved on this device. PlayPrint could not sync them. Reopen the app when connected to try again.'
            : 'Could not sync ' + k + '. Your local data is preserved. Reopen PlayPrint to reconcile.');
        return;
    }
    finally {
        pp680Busy.delete(k);
    }
    pp680Notify(k);
    const section = collectionSections.find(name => profileSections[name].key === k);
    if (section)
        updateSharedSection(section);
    if (activityKeys.has(k))
        pp652Schedule();
    if (achievementPreferenceKeys.has(k) && isAchievementMigrationDataRestored(pp680RestoredUid, pp680Uid))
        void pp680RunAchievementMigration();
    if (pp680Pending.has(k))
        pp680Flush(k);
}
function clearActivityReceipts(key, before, after) {
    const raw = localStorage.getItem(pp680Local(receiptKey));
    if (!raw)
        return;
    const receipts = JSON.parse(raw);
    if (invalidateActivityReceipts(receipts, key, before, after))
        localStorage.setItem(pp680Local(receiptKey), JSON.stringify(receipts));
}
export function pp680Write(k, v, old) {
    if (!pp680Keys.has(k))
        return;
    if (achievementPreferenceKeys.has(k)) {
        const preferences = Object.fromEntries([...achievementPreferenceKeys].map(key => [
            key,
            key === k ? v : localStorage.getItem(pp680Local(key)),
        ]));
        for (const signal of achievementSignalsForPreferenceChange(k, old, v, preferences))
            void recordAchievementActivity(signal);
    }
    if (k === reviewsKey || k === eventsKey)
        clearActivityReceipts(k, old, v);
    pp680Pending.set(k, v);
    failed.delete(k);
    transient.delete(k);
    pp680Notify(k);
    if (k === journalBookmarksKey || k === 'playprint.tierDrafts' || k === 'playprint.tierlists.v6') {
        const prior = pp680Timers.get(k);
        if (prior)
            clearTimeout(prior);
        pp680Timers.set(k, window.setTimeout(() => {
            pp680Timers.delete(k);
            void pp680Flush(k);
        }, 700));
    }
    else {
        void pp680Flush(k);
    }
}
export async function pp680FlushNow(k) {
    if (!pp680Pending?.has(k) && !pp680Busy?.has(k))
        return true;
    if (!navigator.onLine || !pp680FS || !pp680DB || auth.currentUser?.uid !== pp680Uid)
        return false;
    const scheduled = pp680Timers.get(k);
    if (scheduled) {
        clearTimeout(scheduled);
        pp680Timers.delete(k);
    }
    failed.delete(k);
    denied.delete(k);
    transient.delete(k);
    return new Promise(resolve => {
        let complete = false;
        let unsubscribe = () => { };
        const timeout = window.setTimeout(() => finish(false), 30000);
        const finish = (saved) => {
            if (complete)
                return;
            complete = true;
            window.clearTimeout(timeout);
            unsubscribe();
            resolve(saved);
        };
        unsubscribe = pp680Subscribe(k, state => {
            if (state === 'saved')
                finish(true);
            else if (state === 'offline' || state === 'error')
                finish(false);
        });
        if (complete)
            unsubscribe();
        void pp680Flush(k);
    });
}
function updateSharedSection(name) {
    if (sharingDenied.has(name) || !navigator.onLine || auth.currentUser?.uid !== pp680Uid)
        return;
    void syncProfileSection(pp680FS, pp680DB, pp680Uid, name).catch(error => {
        if (errorCode(error) === 'permission-denied')
            sharingDenied.add(name);
        else
            console.warn('Profile section sync', errorCode(error));
    });
}
export function initializePreferenceSync() {
    pp680Keys = new Set([
        IGDB_CATALOG_KEY,
        playPlatformPreferencesKey,
        eventsKey,
        'playprint.artDNA',
        backlogKey,
        'playprint.backlogDates',
        'playprint.backlogHistory.v1',
        'playprint.achievementStatusHistory.v1',
        'playprint.birthYear',
        'playprint.collections.v6',
        'playprint.customGames',
        deletedKey,
        deletedStatusKey,
        'playprint.draft.v1',
        favoritesKey,
        'playprint.journal.v1',
        journalBookmarksKey,
        'playprint.journalPins',
        journalPinOverridesKey,
        'playprint.profile64',
        'playprint.profileName',
        reviewsKey,
        'playprint.scorePreferences',
        'playprint.shelfLayout.v6',
        'playprint.tierDrafts',
        'playprint.tierlists.v6',
        'playprint.theme',
        'playprint.accent',
        'playprint.reviewLayout',
        'playprint.askWeights',
        'playprint.alwaysTips',
        'playprint.seenTips',
        'playprint.journalColor',
        'playprint.journalMode',
        'playprint.backlogSort',
    ]);
    pp680Base = new Map();
    pp680Pending = new Map();
    pp680Busy = new Set();
    pp680Timers = new Map();
    pp680Listeners = new Map();
    window.addEventListener('online', () => {
        pp680Listeners.forEach((_, key) => {
            transient.delete(key);
            pp680Notify(key);
        });
    });
    window.addEventListener('offline', () => pp680Listeners.forEach((_, key) => pp680Notify(key)));
}

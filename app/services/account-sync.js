import { auth } from './auth.js';
let pp680Keys;
let pp680Base;
let pp680Pending;
let pp680Busy;
let pp680FS;
let pp680DB;
let pp680Uid;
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
export async function pp680Prepare(u) {
    if (!u)
        return;
    pp680Uid = u.uid;
    try {
        pp680FS = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
        pp680DB = pp680FS.getFirestore(auth.app);
        const snap = await pp680FS.getDocsFromServer(pp680FS.collection(pp680DB, 'apps', 'playprint', 'users', u.uid, 'preferences'));
        const remote = new Map(snap.docs.map((d) => [d.id, d.data().value]));
        for (const k of pp680Keys) {
            const local = localStorage.getItem(pp680Local(k)), base = localStorage.getItem(pp680Local(k) + '.syncBase');
            if (remote.has(k)) {
                const v = remote.get(k);
                if (typeof v !== 'string')
                    continue;
                pp680Base.set(k, v);
                if (k === 'playprint.seenTips') {
                    const merged = pp681Merge(v, local);
                    localStorage.setItem(pp680Local(k), merged);
                    localStorage.setItem(pp680Local(k) + '.syncBase', v);
                    if (merged !== v)
                        pp680Pending.set(k, merged);
                    continue;
                }
                if (local !== null && local !== v && local !== base) {
                    pp680Backup(k, local);
                    if (base === v) {
                        pp680Pending.set(k, local);
                        continue;
                    }
                    alert('PlayPrint found different saved data for ' +
                        k +
                        '. Your local copy has been backed up. Cloud data will be used.');
                }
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
    }
    catch (e) {
        console.warn('Account sync startup', e);
        alert('Cloud storage unavailable. Local data is preserved. Reopen PlayPrint when connected.');
    }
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
    if (!pp680Base.has(k) || pp680Busy.has(k) || !pp680Pending.has(k))
        return;
    pp680Busy.add(k);
    let v = pp680Pending.get(k);
    const requested = v, base = pp680Base.get(k);
    try {
        if (new TextEncoder().encode(v).length > 850000)
            throw Error('Data exceeds cloud document size');
        await pp680FS.runTransaction(pp680DB, async (t) => {
            const ref = pp680Ref(k), d = await t.get(ref), current = d.exists() ? d.data().value : null;
            if (k === 'playprint.seenTips')
                v = pp681Merge(current, requested);
            else if (current !== base && current !== v)
                throw Error('Cloud conflict');
            t.set(ref, { value: v, updatedAt: pp680FS.serverTimestamp() });
        });
        pp680Base.set(k, v);
        localStorage.setItem(pp680Local(k) + '.syncBase', v);
        if (pp680Pending.get(k) === requested) {
            pp680Pending.delete(k);
            if (k === 'playprint.seenTips')
                localStorage.setItem(pp680Local(k), v);
        }
    }
    catch (e) {
        console.warn('Account sync', k, e);
        pp680Backup(k, v);
        alert('Could not sync ' + k + '. Your local data is preserved. Reopen PlayPrint to reconcile.');
        return;
    }
    finally {
        pp680Busy.delete(k);
    }
    if (pp680Pending.has(k))
        pp680Flush(k);
}
export function pp680Write(k, v) {
    if (!pp680Keys.has(k))
        return;
    pp680Pending.set(k, v);
    pp680Flush(k);
}
export function initializePreferenceSync() {
    pp680Keys = new Set([
        'playprint.activity.v1',
        'playprint.artDNA',
        'playprint.backlog.v1',
        'playprint.backlogDates',
        'playprint.collections.v6',
        'playprint.customGames',
        'playprint.deletedReviewIds',
        'playprint.draft.v1',
        'playprint.favorites',
        'playprint.journal.v1',
        'playprint.journalPins',
        'playprint.profile64',
        'playprint.profileName',
        'playprint.reviews.v1',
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
}

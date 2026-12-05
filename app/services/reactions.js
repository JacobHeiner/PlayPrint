import { activitySectionRef } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
import { scope } from './auth.js';
import { commentState, pp6710Watch, pp679Comments } from './comments.js';
import { pp652Schedule, publicFeed } from './community-feed.js';
import { db, fs, loadPublicProfile } from './profiles.js';
import { community, session } from './runtime.js';
import { pp656Posts, pp657Burst } from '../ui/activity.js';
import { pp672PostKey, saveSocial, social } from '../ui/feed.js';
import { esc, v61dialog } from '../ui/dom.js';
import { ico } from '../ui/icons.js';
import { cancelSocialAchievementEvidence, flushSocialAchievementDelivery, queueSocialAchievementEvidence, recordAchievementActivity, } from './achievement-store.js';
import { incomingReactionSignals, outgoingReactionSignal } from '../domain/social-achievements.js';
const pp677Emoji = {
    like: '👍',
    applause: '👏',
    funny: '😂',
    mindblown: '🤯',
    love: '❤️',
    fire: '🔥',
};
let pp672Subscriptions;
let pp672States;
let pp672Busy;
const evaluatedReactionSnapshots = new Set();
function pp672Paint() {
    for (const b of document.querySelectorAll('[data-656like]')) {
        const x = pp656Posts.get(b.dataset['656like']), key = x && pp672PostKey(x), v = pp672States.get(key);
        if (!v)
            continue;
        const pressed = String(!!v.mine), html = (v.mine ? pp677Emoji[v.mine] || '👍' : ico('Like')) + ' ' + v.count;
        if (b.getAttribute('aria-pressed') !== pressed)
            b.setAttribute('aria-pressed', pressed);
        if (b.dataset.pp677Paint !== html) {
            b.dataset.pp677Paint = html;
            b.innerHTML = html;
        }
        b.setAttribute('aria-label', v.mine ? 'Reaction: ' + v.mine + '. Hold to change' : 'Like. Hold for reactions');
    }
    for (const el of document.querySelectorAll('[data-review-reaction-count]')) {
        const post = pp656Posts.get(el.dataset.reviewReactionCount);
        const key = post && pp672PostKey(post);
        const count = key ? pp672States.get(key)?.count : undefined;
        const value = el.querySelector('span');
        if (count === undefined || !value)
            continue;
        if (value.textContent !== String(count))
            value.textContent = String(count);
        el.setAttribute('aria-label', `${count} reactions`);
    }
    for (const el of document.querySelectorAll('[data-679reactions]')) {
        const x = pp656Posts.get(el.dataset['679reactions']), v = x && pp672States.get(pp672PostKey(x));
        const html = Object.entries(v?.counts || {})
            .sort((a, b) => b[1] - a[1])
            .map(([k, n]) => '<span>' + pp677Emoji[k] + ' <strong>' + n + '</strong></span>')
            .join('');
        if (el.innerHTML !== html)
            el.innerHTML = html;
        el.hidden = !html;
    }
    pp679Comments();
}
const targets = new Set();
const inView = new Set();
const reactionFailures = new Map();
let observer;
export function pp672Watch() {
    if (!publicFeed)
        return;
    observer ??= new IntersectionObserver(entries => {
        for (const entry of entries) {
            const target = entry.target;
            if (entry.isIntersecting && targets.has(target))
                inView.add(target);
            else
                inView.delete(target);
        }
        updateSubscriptions();
    }, { rootMargin: '180px 0px' });
    for (const target of targets) {
        if (target.isConnected)
            continue;
        observer.unobserve(target);
        targets.delete(target);
        inView.delete(target);
    }
    for (const target of document.querySelectorAll('[data-656like], [data-review-reaction-count], [data-679reactions], [data-656comment]')) {
        if (targets.has(target))
            continue;
        targets.add(target);
        observer.observe(target);
    }
    updateSubscriptions();
}
function updateSubscriptions() {
    const keys = new Set();
    const commentKeys = new Set();
    if (!document.hidden)
        for (const el of inView) {
            const reactionId = el.dataset['656like'] || el.dataset.reviewReactionCount || el.dataset['679reactions'];
            const id = reactionId || el.dataset['656comment'];
            const post = id && pp656Posts.get(id);
            const key = post && pp672PostKey(post);
            if (key) {
                commentKeys.add(key);
                if (reactionId)
                    keys.add(key);
            }
        }
    pp6710Watch(commentKeys);
    for (const [key, stop] of pp672Subscriptions) {
        if (!keys.has(key)) {
            stop();
            pp672Subscriptions.delete(key);
        }
    }
    for (const key of keys) {
        if (pp672Subscriptions.has(key) || (reactionFailures.get(key) ?? 0) > Date.now())
            continue;
        const ref = fs.collection(fs.doc(publicFeed, key), 'reactions');
        pp672Subscriptions.set(key, fs.onSnapshot(ref, (snap) => {
            const mine = scope ? snap.docs.find((d) => d.id === scope) : null;
            const counts = {};
            const rows = [];
            for (const d of snap.docs) {
                const reaction = d.data().reaction;
                if (!Object.hasOwn(pp677Emoji, reaction))
                    continue;
                counts[reaction] = (counts[reaction] || 0) + 1;
                rows.push({ uid: d.id, reaction });
            }
            pp672States.set(key, { count: snap.size, mine: mine?.data().reaction || null, counts, rows });
            if (scope) {
                const ownedPost = [...pp656Posts.values()].find(post => pp672PostKey(post) === key);
                if (ownedPost?.authorId === scope) {
                    const snapshotKey = `${scope}:${key}`;
                    const retroactive = !evaluatedReactionSnapshots.has(snapshotKey);
                    evaluatedReactionSnapshots.add(snapshotKey);
                    const signals = incomingReactionSignals(scope, key, ownedPost.type, rows.map(row => ({ actorId: row.uid, reaction: row.reaction })), Date.now(), retroactive);
                    for (const signal of signals)
                        void recordAchievementActivity(signal);
                }
            }
            if (pp672States.size > 200) {
                const oldest = [...pp672States.keys()].find(id => !pp672Subscriptions.has(id));
                if (oldest)
                    pp672States.delete(oldest);
            }
            pp672Paint();
        }, (err) => {
            const code = errorCode(err);
            console.warn('Reaction read failed', code);
            pp672Subscriptions.delete(key);
            reactionFailures.set(key, code === 'permission-denied' ? Infinity : Date.now() + 60000);
        }));
    }
    pp672Paint();
}
async function openReactionList(trigger) {
    const post = pp656Posts.get(trigger.dataset['679reactions']);
    const key = post && pp672PostKey(post);
    let rows = key ? pp672States.get(key)?.rows : undefined;
    const dialog = v61dialog(`<div class="row"><h3>Reactions</h3>
    <form method="dialog"><button autofocus>Close</button></form></div>
    <p role="status">${key ? 'Loading players…' : 'No reactions yet.'}</p>
    <ul class="reactionPeople"></ul>`);
    dialog.setAttribute('aria-label', 'Reactions');
    if (key && !rows) {
        try {
            const snapshot = await fs.getDocs(fs.collection(fs.doc(publicFeed, key), 'reactions'));
            rows = snapshot.docs.map(doc => ({ uid: doc.id, reaction: doc.data().reaction }))
                .filter(row => Object.hasOwn(pp677Emoji, row.reaction));
        }
        catch {
            dialog.querySelector('[role="status"]').textContent = 'Unable to load reactions.';
            return;
        }
    }
    if (!rows?.length) {
        dialog.querySelector('[role="status"]').textContent = 'No reactions yet.';
        return;
    }
    const names = await Promise.all(rows.map(async ({ uid }) => {
        try {
            const profile = await loadPublicProfile(uid);
            return String(profile?.displayName || 'Player');
        }
        catch {
            return 'Player';
        }
    }));
    if (!dialog.open)
        return;
    dialog.querySelector('[role="status"]')?.remove();
    dialog.querySelector('ul').innerHTML = rows.map(({ reaction }, i) => `<li><span>${esc(names[i])}</span><span role="img" aria-label="${reaction === 'mindblown' ? 'Mind blown' : reaction}">${pp677Emoji[reaction]}</span></li>`).join('');
}
export function pp677PickerInit() {
    document.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-679reactions]');
        if (trigger)
            void openReactionList(trigger);
    });
    document.addEventListener('visibilitychange', pp672Watch);
    window.addEventListener('online', pp672Watch);
    setInterval(() => {
        if (document.hidden)
            return;
        commentState.pp679Tick++;
        pp679Comments();
    }, 5000);
    setInterval(() => { if (!document.hidden)
        updateSubscriptions(); }, 30000);
    let gesture = null, suppress = null;
    const names = Object.keys(pp677Emoji);
    function close() {
        if (!gesture)
            return;
        clearTimeout(gesture.timer);
        gesture.pill?.remove();
        gesture = null;
    }
    function open(g) {
        if (gesture !== g)
            return;
        const pill = document.createElement('div');
        pill.className = 'pp677picker';
        for (const name of names) {
            const item = document.createElement('span');
            item.textContent = pp677Emoji[name];
            pill.append(item);
        }
        document.body.append(pill);
        const r = g.b.getBoundingClientRect();
        pill.style.left =
            Math.max(4, Math.min(innerWidth - pill.offsetWidth - 4, r.left + r.width / 2 - pill.offsetWidth / 2)) +
                'px';
        pill.style.top = Math.max(4, r.top - pill.offsetHeight - 8) + 'px';
        g.pill = pill;
        g.active = -1;
        try {
            g.b.setPointerCapture(g.pointer);
        }
        catch { }
        try {
            navigator.vibrate?.(10);
        }
        catch { }
    }
    function move(e) {
        const g = gesture;
        if (!g || e.pointerId !== g.pointer)
            return;
        if (!g.pill) {
            if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 12)
                close();
            return;
        }
        if (e.cancelable)
            e.preventDefault();
        const r = g.pill.getBoundingClientRect();
        const active = e.clientX >= r.left - 8 &&
            e.clientX <= r.right + 8 &&
            e.clientY >= r.top - 45 &&
            e.clientY <= r.bottom + 28
            ? Math.max(0, Math.min(names.length - 1, Math.floor((e.clientX - r.left - 8) / 43)))
            : -1;
        if (active !== g.active) {
            g.active = active;
            [...g.pill.children].forEach((el, i) => el.classList.toggle('active', i === active));
            if (active >= 0)
                try {
                    navigator.vibrate?.(7);
                }
                catch { }
        }
    }
    document.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('[data-656like]');
        if (!b || b.disabled || session.guest || e.button !== 0)
            return;
        close();
        const g = { b, pointer: e.pointerId, x: e.clientX, y: e.clientY };
        gesture = g;
        g.timer = setTimeout(() => open(g), 360);
    }, true);
    document.addEventListener('pointermove', move, { capture: true, passive: false });
    document.addEventListener('pointerup', (e) => {
        const g = gesture;
        if (!g || e.pointerId !== g.pointer)
            return;
        if (g.pill) {
            move(e);
            suppress = { b: g.b, until: Date.now() + 700 };
            e.preventDefault();
            const id = g.b.dataset['656like'], x = pp656Posts.get(id), choice = names[g.active];
            if (choice && x)
                community.toggleReaction(pp672PostKey(x), id, g.b, choice);
        }
        close();
    }, true);
    document.addEventListener('pointercancel', close, true);
    document.addEventListener('contextmenu', (e) => {
        if (e.target.closest('[data-656like]'))
            e.preventDefault();
    }, true);
    window.addEventListener('click', (e) => {
        if (suppress &&
            Date.now() < suppress.until &&
            e.target.closest('[data-656like]') === suppress.b) {
            e.preventDefault();
            e.stopImmediatePropagation();
            suppress = null;
        }
    }, true);
}
export function initializeReactions() {
    evaluatedReactionSnapshots.clear();
    pp672Subscriptions = new Map();
    pp672States = new Map();
    pp672Busy = new Set();
    community.reactionState = (key) => pp672States.get(key);
    community.toggleReaction = async (key, id, b, choice = null) => {
        if (!scope || !key || !publicFeed) {
            alert('This post is not yet synced. Please try again.');
            return;
        }
        const actorUid = scope;
        if (pp672Busy.has(key))
            return;
        pp672Busy.add(key);
        b.disabled = true;
        const activity = pp656Posts.get(id);
        const evidenceId = `${key}__${actorUid}`;
        const queued = activity?.authorId && activity.authorId !== actorUid &&
            (choice !== null || !pp672States.get(key)?.mine)
            ? queueSocialAchievementEvidence({
                id: evidenceId, actorUid, recipientUid: activity.authorId, kind: 'reaction', postId: key,
                postType: activity.type, reaction: choice || 'like',
            })
            : false;
        try {
            const postRef = fs.doc(publicFeed, key);
            const ref = fs.doc(fs.collection(postRef, 'reactions'), actorUid);
            const selected = await fs.runTransaction(db, async (t) => {
                const [post, snap] = await Promise.all([t.get(postRef), t.get(ref)]);
                const row = pp656Posts.get(id);
                const protectedPost = !post.exists() && row?.authorId ? await t.get(fs.doc(activitySectionRef(fs, db, row.authorId, row.type === 'review' ? 'reviews' : 'activity'), 'posts', key)) : null;
                if (!post.exists() && !protectedPost?.exists()) {
                    pp652Schedule();
                    throw Object.assign(new Error('Post missing'), { code: 'post-missing' });
                }
                if (snap.exists()) {
                    if (!choice || snap.data().reaction === choice) {
                        t.delete(ref);
                        return null;
                    }
                    t.update(ref, { reaction: choice });
                    return choice;
                }
                const reaction = choice || 'like';
                t.set(ref, { reaction, createdAt: fs.serverTimestamp() });
                return reaction;
            });
            if (scope !== actorUid) {
                if (queued)
                    cancelSocialAchievementEvidence(actorUid, evidenceId);
                return;
            }
            if (!selected && queued)
                cancelSocialAchievementEvidence(actorUid, evidenceId);
            const v = social({ id });
            v.liked = !!selected;
            v.likers = selected ? ['You'] : [];
            saveSocial({ id }, v);
            if (selected && scope === actorUid && activity?.authorId !== actorUid) {
                const signal = outgoingReactionSignal(actorUid, key, activity?.authorId, Date.now());
                if (signal)
                    void recordAchievementActivity(signal);
                if (activity?.authorId)
                    void flushSocialAchievementDelivery();
            }
            pp672Paint();
            if (selected) {
                pp657Burst(b, true);
                b.animate([
                    { transform: 'scale(.85) rotate(-8deg)' },
                    { transform: 'scale(1.22) rotate(5deg)' },
                    { transform: 'scale(1) rotate(0)' },
                ], { duration: 320 });
                try {
                    navigator.vibrate?.(12);
                }
                catch { }
            }
        }
        catch (e) {
            if (queued)
                cancelSocialAchievementEvidence(actorUid, evidenceId);
            console.warn('Reaction write failed', errorCode(e));
            alert('Unable to save reaction (' +
                (errorCode(e) || e.name || 'unknown') +
                '). Please report this code.');
        }
        finally {
            pp672Busy.delete(key);
            b.disabled = false;
        }
    };
}

import { errorCode } from './firebase-types.js';
import { score } from '../domain/scoring.js';
import { scope } from './auth.js';
import { gameKey } from './catalog.js';
import { commentState, pp6710Watch, pp679Comments } from './comments.js';
import { publicFeed } from './community-feed.js';
import { db, fs, profiles } from './profiles.js';
import { community, session } from './runtime.js';
import { reviewLibrary } from '../state/review-library.js';
import { pp656Posts, pp657Burst } from '../ui/activity.js';
import { pp672PostKey, saveSocial, social } from '../ui/feed.js';
import { esc, v61dialog } from '../ui/dom.js';
import { ico } from '../ui/icons.js';
import { pp645id } from '../ui/journal.js';
import { pp64events, pp64profile, pp64word } from '../ui/profile.js';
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
export function pp672Watch() {
    if (!publicFeed)
        return;
    const keys = new Set();
    for (const el of document.querySelectorAll('[data-656like], [data-review-reaction-count], [data-679reactions]')) {
        const id = el.dataset['656like'] || el.dataset.reviewReactionCount || el.dataset['679reactions'];
        const post = id && pp656Posts.get(id);
        const key = post && pp672PostKey(post);
        if (key)
            keys.add(key);
    }
    pp6710Watch(keys);
    for (const [key, stop] of pp672Subscriptions) {
        if (!keys.has(key)) {
            stop();
            pp672Subscriptions.delete(key);
            pp672States.delete(key);
        }
    }
    for (const key of keys) {
        if (pp672Subscriptions.has(key))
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
            pp672Paint();
        }, (err) => {
            console.warn('Reaction read failed', errorCode(err));
            pp672States.delete(key);
        }));
    }
    pp672Paint();
}
async function openReactionList(trigger) {
    const post = pp656Posts.get(trigger.dataset['679reactions']);
    const key = post && pp672PostKey(post);
    const rows = key ? pp672States.get(key)?.rows : undefined;
    const dialog = v61dialog(`<div class="row"><h3>Reactions</h3>
    <form method="dialog"><button autofocus>Close</button></form></div>
    <p role="status">${rows?.length ? 'Loading players…' : 'No reactions yet.'}</p>
    <ul class="reactionPeople"></ul>`);
    dialog.setAttribute('aria-label', 'Reactions');
    if (!rows?.length)
        return;
    const names = await Promise.all(rows.map(async ({ uid }) => {
        try {
            const profile = await fs.getDoc(fs.doc(profiles, uid));
            return String(profile.data()?.displayName || 'Player');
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
    setInterval(() => {
        commentState.pp679Tick++;
        pp679Comments();
    }, 5000);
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
    pp672Subscriptions = new Map();
    pp672States = new Map();
    pp672Busy = new Set();
    community.reactionState = (key) => pp672States.get(key);
    community.toggleReaction = async (key, id, b, choice = null) => {
        if (!scope || !key || !publicFeed) {
            alert('This post is not yet synced. Please try again.');
            return;
        }
        if (pp672Busy.has(key))
            return;
        pp672Busy.add(key);
        b.disabled = true;
        try {
            const postRef = fs.doc(publicFeed, key);
            const post = await fs.getDocFromServer(postRef);
            if (!post.exists()) {
                const x = pp656Posts.get(id);
                if (!x?.local)
                    throw Object.assign(new Error('Post missing'), { code: 'post-missing' });
                const p = pp64profile(), review = x.type === 'review', original = review
                    ? reviewLibrary.library.find((y) => y.id === x.id)
                    : pp64events().find((y) => pp645id(y) === pp645id(x));
                if (!original)
                    throw Object.assign(new Error('Local post missing'), { code: 'local-post-missing' });
                const payload = {
                    authorId: scope,
                    displayName: String(p.name || session.defaultName).slice(0, 80),
                    icon: Number(p.icon) || 0,
                    color: p.color || '#8265bd',
                    iconColor: p.iconColor || '#ffffff',
                    ringColor: p.ringColor || p.color || '#8265bd',
                    type: review ? 'review' : 'status',
                    name: String(original.name || x.name).slice(0, 160),
                    time: Number(review ? original.saved : original.time),
                    score: review ? score(original) : 0,
                    note: String(original.note || '').slice(0, 5000),
                    action: review ? 'posted a review' : String(pp64word(original)).slice(0, 80),
                    gameId: String(review ? gameKey(original) : original.gameId || '').slice(0, 300),
                };
                try {
                    await fs.setDoc(postRef, payload);
                }
                catch (err) {
                    throw Object.assign(new Error('Post sync failed'), {
                        code: 'post-sync/' + (errorCode(err) || 'unknown'),
                    });
                }
            }
            const ref = fs.doc(fs.collection(postRef, 'reactions'), scope);
            const selected = await fs.runTransaction(db, async (t) => {
                const snap = await t.get(ref);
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
            const v = social({ id });
            v.liked = !!selected;
            v.likers = selected ? ['You'] : [];
            saveSocial({ id }, v);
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

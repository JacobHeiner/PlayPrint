import { errorCode } from './firebase-types.js';
import { scope } from './auth.js';
import { publicFeed } from './community-feed.js';
import { fs, pp651Avatar, profiles } from './profiles.js';
import { pp672Watch } from './reactions.js';
import { community } from './runtime.js';
import { pp656Posts } from '../ui/activity.js';
import { esc, v61dialog } from '../ui/dom.js';
import { pp672PostKey } from '../ui/feed.js';
import { ico } from '../ui/icons.js';
export const commentState = {};
let pp6710Rows;
let pp6710Subs;
let pp6710Profiles;
let pp6710Dialogs;
function pp6710Key(id) {
    const x = pp656Posts.get(id);
    return x && pp672PostKey(x);
}
export function pp6710Watch(keys) {
    for (const [key, stop] of pp6710Subs) {
        if (!keys.has(key) && !pp6710Dialogs.has(key)) {
            stop();
            pp6710Subs.delete(key);
            pp6710Rows.delete(key);
        }
    }
    for (const key of new Set([...keys, ...pp6710Dialogs.keys()])) {
        if (pp6710Subs.has(key))
            continue;
        pp6710Subs.set(key, fs.onSnapshot(fs.collection(fs.doc(publicFeed, key), 'comments'), (snap) => {
            const rows = snap.docs
                .map((d) => ({ ...d.data(), id: d.id }))
                .sort((a, b) => (a.createdAt?.toMillis() || Date.now()) - (b.createdAt?.toMillis() || Date.now()));
            pp6710Rows.set(key, rows);
            pp6710Draw(key);
            for (const c of rows) {
                if (pp6710Profiles.has(c.authorId))
                    continue;
                pp6710Profiles.set(c.authorId, null);
                fs.getDoc(fs.doc(profiles, c.authorId))
                    .then((p) => {
                    pp6710Profiles.set(c.authorId, p.data() || {});
                    pp6710Draw(key);
                })
                    .catch(() => { });
            }
        }, () => {
            pp6710Rows.set(key, null);
            pp6710Draw(key);
        }));
    }
}
function pp6710Author(c) {
    const p = pp6710Profiles.get(c.authorId);
    return ('<span class="pp6710author">' +
        (p ? pp651Avatar(p) : '') +
        '<strong>' +
        esc(p?.displayName || 'Player') +
        '</strong></span>');
}
function pp6710Draw(key) {
    pp679Comments();
    const d = pp6710Dialogs.get(key);
    if (!d?.isConnected)
        return;
    const rows = pp6710Rows.get(key), el = d.querySelector('.commentThread');
    const html = rows === null
        ? '<p>Comments unavailable.</p>'
        : !rows
            ? '<p>Loading comments…</p>'
            : rows
                .map((c) => '<div class="commentBubble">' +
                pp6710Author(c) +
                '<p>' +
                esc(c.text) +
                '</p>' +
                (scope === c.authorId
                    ? '<button data-6710edit="' +
                        esc(c.id) +
                        '">Edit</button> <button data-6710delete="' +
                        esc(c.id) +
                        '">Delete</button>'
                    : '') +
                '</div>')
                .join('') || '<p>No comments yet.</p>';
    if (el.dataset.html !== html) {
        el.dataset.html = html;
        el.innerHTML = html;
    }
}
export function pp679Comments() {
    for (const b of document.querySelectorAll('[data-656comment]:not([data-679carousel])')) {
        const rows = pp6710Rows.get(pp6710Key(b.dataset['656comment'])), html = ico('Comment') + ' ' + (rows?.length ?? '');
        if (b.dataset.pp6710Paint !== html) {
            b.dataset.pp6710Paint = html;
            b.innerHTML = html;
        }
    }
    for (const el of document.querySelectorAll('[data-679carousel]')) {
        const id = el.dataset['679carousel'], rows = pp6710Rows.get(pp6710Key(id)) || [], c = rows[commentState.pp679Tick % Math.max(1, rows.length)], preview = el.querySelector('.pp679preview'), html = c
            ? pp6710Author(c) + '<span>' + esc(c.text) + '</span>'
            : pp6710Rows.get(pp6710Key(id)) === null
                ? 'Comments unavailable'
                : pp6710Rows.has(pp6710Key(id))
                    ? 'Be the first to comment'
                    : 'Loading comments…';
        if (preview.innerHTML !== html) {
            preview.innerHTML = html;
            if (c && rows.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
                preview.animate([
                    { opacity: 0, transform: 'translateX(12px)' },
                    { opacity: 1, transform: 'translateX(0)' },
                ], { duration: 250 });
        }
        el.querySelector('small').textContent = rows.length
            ? 'View all ' + rows.length + ' comments ›'
            : 'View comments ›';
    }
}
export function initializeComments() {
    pp6710Rows = new Map();
    pp6710Subs = new Map();
    pp6710Profiles = new Map();
    pp6710Dialogs = new Map();
    community.openComments = function (key) {
        if (!key || !publicFeed) {
            alert('This post is not synced yet.');
            return;
        }
        if (pp6710Dialogs.has(key))
            return;
        const d = v61dialog('<h3>Comments</h3><div class="commentThread"></div>' +
            (scope
                ? '<textarea maxlength="5000" placeholder="Write a comment"></textarea><button data-6710post>Post comment</button>'
                : '<p>Sign in to comment.</p>') +
            '<button data-close>Back</button>');
        pp6710Dialogs.set(key, d);
        d.addEventListener('close', () => {
            pp6710Dialogs.delete(key);
            pp672Watch();
        }, { once: true });
        pp672Watch();
        pp6710Draw(key);
        d.onclick = async (e) => {
            const b = e.target.closest('button');
            if (!b)
                return;
            if (b.hasAttribute('data-close')) {
                d.close();
                return;
            }
            if (!scope || b.disabled)
                return;
            const ref = fs.collection(fs.doc(publicFeed, key), 'comments');
            b.disabled = true;
            try {
                if (b.hasAttribute('data-6710post')) {
                    const f = d.querySelector('textarea'), t = f.value.trim();
                    if (t) {
                        await fs.addDoc(ref, { authorId: scope, text: t, createdAt: fs.serverTimestamp() });
                        if (f.value.trim() === t)
                            f.value = '';
                    }
                }
                else if (b.hasAttribute('data-6710delete')) {
                    if (confirm('Delete your comment?'))
                        await fs.deleteDoc(fs.doc(ref, b.dataset['6710delete']));
                }
                else if (b.hasAttribute('data-6710edit')) {
                    const c = pp6710Rows.get(key)?.find((c) => c.id === b.dataset['6710edit']);
                    const t = prompt('Edit comment', c?.text || '');
                    if (t !== null && t.trim() && t.trim().length <= 5000)
                        await fs.updateDoc(fs.doc(ref, c.id), { text: t.trim() });
                }
            }
            catch (err) {
                alert('Unable to save comment (' + (errorCode(err) || 'unknown') + ').');
            }
            finally {
                b.disabled = false;
            }
        };
    };
    commentState.pp679Tick = 0;
}

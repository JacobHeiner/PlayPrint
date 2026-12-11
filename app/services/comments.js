import { scope } from './auth.js';
import { publicFeed } from './community-feed.js';
import { errorCode } from './firebase-types.js';
import { db, fs, loadPublicProfile, pp651Avatar } from './profiles.js';
import { community } from './runtime.js';
import { navigation } from '../state/navigation.js';
import { pp656Posts } from '../ui/activity.js';
import { esc, v61dialog } from '../ui/dom.js';
import { designConfirm } from '../ui/design-dialog.js';
import { pp672PostKey } from '../ui/feed.js';
import { commentIcon } from '../ui/icons.js';
import { pp64avatar, pp64profile } from '../ui/profile.js';
import { pp651Open } from '../ui/public-profile.js';
import { render } from '../ui/shell.js';
import { incomingCommentSignals, outgoingCommentSignal } from '../domain/social-achievements.js';
import { cancelSocialAchievementEvidence, flushSocialAchievementDelivery, queueSocialAchievementEvidence, recordAchievementActivity, updateQueuedSocialAchievementComment, } from './achievement-store.js';
const pageSize = 20;
const counts = new Map();
const previews = new Map();
const open = new Map();
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
export const commentState = { pp679Tick: 0 };
function collection(key, name) {
    return fs.collection(fs.doc(publicFeed, key), name);
}
function row(doc) {
    return { ...doc.data(), id: doc.id };
}
function profile(uid) {
    return loadPublicProfile(uid).then(value => value || {}).catch(() => ({}));
}
const commentCountTtl = 120000;
let repliesRestricted = false;
function count(key, refresh = false) {
    const cached = counts.get(key);
    if (!refresh && cached && Date.now() - cached.time < commentCountTtl)
        return cached.result;
    const tops = collection(key, 'comments');
    const result = Promise.all([
        fs.getCountFromServer(tops),
        fs.getCountFromServer(fs.query(tops, fs.where('deleted', '==', true))),
        repliesRestricted ? Promise.resolve(0) : fs.getCountFromServer(collection(key, 'commentReplies'))
            .then((snapshot) => snapshot.data().count)
            .catch((error) => {
            if (errorCode(error) === 'permission-denied') {
                repliesRestricted = true;
                console.warn('Comment reply count', 'permission-denied');
                return 0;
            }
            throw error;
        }),
    ]).then(([comments, deleted, replies]) => Math.max(0, comments.data().count - deleted.data().count) + replies);
    const entry = { time: Date.now(), result };
    counts.set(key, entry);
    result.catch(error => {
        if (counts.get(key) === entry && errorCode(error) !== 'permission-denied')
            entry.time = Date.now() - commentCountTtl + 30000;
    });
    return result;
}
function keyFor(id) {
    const post = id && pp656Posts.get(id);
    return post ? pp672PostKey(post) : null;
}
const evaluatedOwnedComments = new Map();
async function evaluateOwnedPostComments(key) {
    if (!scope)
        return;
    const post = [...pp656Posts.values()].find(item => pp672PostKey(item) === key);
    if (post?.authorId !== scope)
        return;
    const cached = evaluatedOwnedComments.get(key);
    if (cached && Date.now() - cached < 30_000)
        return;
    evaluatedOwnedComments.set(key, Date.now());
    try {
        const [comments, replies] = await Promise.all([
            fs.getDocs(collection(key, 'comments')),
            fs.getDocs(collection(key, 'commentReplies')),
        ]);
        if (scope !== post.authorId)
            return;
        const evidence = [...comments.docs, ...replies.docs].map(doc => ({
            id: `${doc.ref.parent.id}:${doc.id}`,
            authorId: String(doc.data().authorId || ''),
            text: String(doc.data().text || ''),
            deleted: doc.data().deleted === true,
        }));
        for (const signal of incomingCommentSignals(scope, key, evidence, Date.now(), true))
            void recordAchievementActivity(signal);
    }
    catch (error) {
        evaluatedOwnedComments.delete(key);
        console.warn('Achievement comment evaluation', errorCode(error) || 'unavailable');
    }
}
export function pp6710Watch(keys) {
    if (!scope || document.hidden || !navigator.onLine)
        return;
    for (const key of keys) {
        void count(key).then(pp679Comments, () => { });
    }
    for (const el of document.querySelectorAll('[data-679carousel]')) {
        const key = keyFor(el.dataset['679carousel']);
        if (!key || !keys.has(key) || Date.now() - (previews.get(key)?.time ?? 0) < commentCountTtl)
            continue;
        const entry = { time: Date.now(), rows: [], authors: new Map() };
        previews.set(key, entry);
        void fs.getDocs(fs.query(collection(key, 'comments'), fs.orderBy('createdAt', 'desc'), fs.limit(3)))
            .then((snap) => {
            entry.rows = snap.docs.map(row).filter((comment) => !comment.deleted);
            pp679Comments();
            for (const comment of entry.rows) {
                void profile(comment.authorId).then((author) => {
                    entry.authors.set(comment.authorId, author);
                    pp679Comments();
                });
            }
        }).catch(error => {
            console.warn('Comment preview', errorCode(error));
        });
    }
}
export function pp679Comments() {
    for (const el of document.querySelectorAll('[data-review-comment-count]')) {
        const key = keyFor(el.dataset.reviewCommentCount);
        const pending = scope && key && counts.get(key)?.result;
        if (!pending)
            continue;
        void pending.then((total) => {
            if (!el.isConnected || counts.get(key)?.result !== pending)
                return;
            const value = el.querySelector('span');
            if (value && value.textContent !== String(total))
                value.textContent = String(total);
            el.setAttribute('aria-label', `${total} comments`);
        }, () => { });
    }
    for (const b of document.querySelectorAll('[data-656comment]')) {
        const key = keyFor(b.dataset['656comment']);
        if (!b.hasAttribute('aria-label'))
            b.setAttribute('aria-label', 'Comments');
        const carousel = b.hasAttribute('data-679carousel');
        const label = carousel ? b.querySelector('.commentPreviewCount') : b;
        const preview = b.querySelector('.pp679preview');
        const previewText = preview?.querySelector('.commentPreviewText');
        const avatar = preview?.querySelector('.commentPreviewAvatar');
        if (preview && previewText && avatar) {
            const entry = key ? previews.get(key) : undefined;
            const rows = entry?.rows || [];
            const tick = commentState.pp679Tick;
            const comment = scope ? rows[tick % Math.max(1, rows.length)] : undefined;
            const prompts = ['Share your thoughts', 'Join the conversation', 'Debate below'];
            const text = comment?.text ?? (!scope && key ? 'Sign in to view comments' : prompts[tick % prompts.length]);
            avatar.hidden = !comment;
            const image = comment ? pp651Avatar(entry?.authors.get(comment.authorId) || {}) : '';
            if (avatar.innerHTML !== image)
                avatar.innerHTML = image;
            if (previewText.textContent !== text) {
                previewText.textContent = text;
                if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                    preview.animate([{ opacity: 0, transform: 'translateX(8px)' }, { opacity: 1, transform: 'none' }], 200);
                }
            }
        }
        b.setAttribute('aria-haspopup', 'dialog');
        b.setAttribute('aria-expanded', String(!!key && open.has(key)));
        const pending = scope && key && counts.get(key)?.result;
        if (!pending)
            continue;
        void pending.then((total) => {
            if (!b.isConnected || !label || counts.get(key)?.result !== pending)
                return;
            const html = `${commentIcon()} <span>${total}</span>`;
            if (label.innerHTML !== html)
                label.innerHTML = html;
            b.setAttribute('aria-label', `Comments (${total})`);
        }, () => { });
    }
}
function ago(comment) {
    const time = comment.createdAt?.toMillis() ?? comment.localTime;
    if (time === undefined)
        return 'Just now';
    const seconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
    if (seconds < 60)
        return 'Just now';
    if (seconds < 3600)
        return relative.format(-Math.floor(seconds / 60), 'minute');
    if (seconds < 86400)
        return relative.format(-Math.floor(seconds / 3600), 'hour');
    if (seconds < 2592000)
        return relative.format(-Math.floor(seconds / 86400), 'day');
    if (seconds < 31536000)
        return relative.format(-Math.floor(seconds / 2592000), 'month');
    return relative.format(-Math.floor(seconds / 31536000), 'year');
}
function button(action, label, html = esc(label)) {
    return `<button type="button" data-comment-action="${action}" aria-label="${esc(label)}">${html}</button>`;
}
function draftStore(key, draft) {
    const storageKey = `playprint.commentDraft.${scope}.${key}`;
    try {
        if (!draft)
            return JSON.parse(localStorage.getItem(storageKey) || '{"text":""}');
        if (draft.text || draft.reply)
            localStorage.setItem(storageKey, JSON.stringify(draft));
        else
            localStorage.removeItem(storageKey);
    }
    catch {
        // The open composer still works when local storage is unavailable.
    }
    return draft || { text: '' };
}
function remoteSource(key, uid) {
    const tops = collection(key, 'comments');
    const replies = collection(key, 'commentReplies');
    const replyQuery = (id) => fs.query(replies, fs.where('parentId', '==', id));
    return {
        total: (refresh) => count(key, refresh),
        async replyCount(parentId) {
            return (await fs.getCountFromServer(replyQuery(parentId))).data().count;
        },
        async page(parentId, cursor) {
            const ordered = fs.query(parentId ? replyQuery(parentId) : tops, fs.orderBy('createdAt', parentId ? 'asc' : 'desc'));
            const after = cursor && typeof cursor !== 'string' ? [fs.startAfter(cursor)] : [];
            const snap = await fs.getDocs(fs.query(ordered, ...after, fs.limit(pageSize)));
            void evaluateOwnedPostComments(key);
            return { rows: snap.docs.map(row), more: snap.size === pageSize, cursor: snap.docs.at(-1) };
        },
        async add(text, target) {
            const data = {
                authorId: uid,
                text,
                ...(target ? { parentId: target.parentId } : {}),
                ...(target?.replyId ? { replyToId: target.replyId, replyToAuthorId: target.authorId } : {}),
            };
            const targetCollection = target ? replies : tops;
            const post = [...pp656Posts.values()].find(item => pp672PostKey(item) === key);
            const ref = fs.doc(targetCollection);
            const collectionName = target ? 'commentReplies' : 'comments';
            const evidenceId = `${key}__comment__${ref.id}`;
            const queued = post?.authorId && post.authorId !== uid
                ? queueSocialAchievementEvidence({
                    id: evidenceId, actorUid: uid, recipientUid: post.authorId, kind: 'comment', postId: key,
                    postType: post.type, collectionName, commentId: ref.id, text,
                })
                : false;
            try {
                await fs.setDoc(ref, { ...data, createdAt: fs.serverTimestamp() });
            }
            catch (error) {
                if (queued)
                    cancelSocialAchievementEvidence(uid, evidenceId);
                throw error;
            }
            if (post?.authorId && post.authorId !== uid) {
                void flushSocialAchievementDelivery();
            }
            return { ...data, id: ref.id, localTime: Date.now() };
        },
        async edit(comment, text) {
            await fs.updateDoc(fs.doc(comment.parentId ? replies : tops, comment.id), { text });
            const post = [...pp656Posts.values()].find(item => pp672PostKey(item) === key);
            if (post?.authorId && post.authorId !== uid && updateQueuedSocialAchievementComment(uid, key, comment.parentId ? 'commentReplies' : 'comments', comment.id, text))
                void flushSocialAchievementDelivery();
        },
        async remove(comment) {
            if (comment.parentId)
                await fs.deleteDoc(fs.doc(replies, comment.id));
            else
                await fs.updateDoc(fs.doc(tops, comment.id), { text: '', deleted: true });
        },
    };
}
export function openLocalComments(id, read, write) {
    const uid = scope || 'local';
    const stored = () => read().map((item, index) => ({ ...item, id: item.id || `legacy-${index}` }));
    const asComment = (item) => ({ ...item, localTime: item.time, authorId: uid });
    showComments(`local.${id}`, uid, {
        async total() {
            return stored().filter((item) => !item.deleted).length;
        },
        async replyCount(parentId) {
            return stored().filter((item) => item.parentId === parentId).length;
        },
        async page(parentId, cursor) {
            const all = stored().filter((item) => item.parentId === parentId)
                .sort((a, b) => parentId ? a.time - b.time : b.time - a.time);
            const start = cursor ? all.findIndex((item) => item.id === cursor) + 1 : 0;
            const rows = all.slice(start, start + pageSize);
            return { rows: rows.map(asComment), more: start + pageSize < all.length, cursor: rows.at(-1)?.id };
        },
        async add(text, target) {
            const item = { id: crypto.randomUUID(), time: Date.now(), text, ...(target ? { parentId: target.parentId } : {}) };
            write([...stored(), item]);
            return asComment(item);
        },
        async edit(comment, text) {
            write(stored().map((item) => item.id === comment.id ? { ...item, text } : item));
        },
        async remove(comment) {
            const rows = stored();
            write(comment.parentId
                ? rows.filter((item) => item.id !== comment.id)
                : rows.map((item) => item.id === comment.id ? { ...item, text: '', deleted: true } : item));
        },
    }, true);
}
function showComments(key, uid, source, local = false) {
    if (open.has(key))
        return;
    const top = { rows: [], more: true };
    const threads = new Map();
    const authors = new Map();
    const pendingProfiles = new Set();
    const d = v61dialog(`
    <header class="commentHeader">
      <h2 id="commentHeading">Comments <span></span></h2>
      ${button('close', 'Close comments', '×')}
    </header>
    <section class="commentList" aria-label="Comments"></section>
    <form class="commentComposer">
      <div class="commentContext" hidden><span></span>${button('cancel', 'Cancel', '×')}</div>
      <div class="commentInput">${pp64avatar(pp64profile())}
        <textarea rows="1" maxlength="5000" aria-label="Add a comment"></textarea>
        <button type="submit" class="commentSend" aria-label="Send comment" disabled>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 9-18 9 3-9-3-9Zm3 9h15"/></svg>
        </button>
      </div>
      <p class="commentError" role="alert" hidden></p>
    </form>
  `);
    d.classList.add('commentSheet');
    d.setAttribute('aria-labelledby', 'commentHeading');
    open.set(key, d);
    const list = d.querySelector('.commentList');
    const headingCount = d.querySelector('h2 span');
    const form = d.querySelector('form');
    const input = d.querySelector('textarea');
    const send = d.querySelector('.commentSend');
    const context = d.querySelector('.commentContext');
    const error = d.querySelector('.commentError');
    const viewport = window.visualViewport;
    let draft = draftStore(key);
    let editing;
    let saving = false;
    let menu;
    let newRow;
    let pendingTotal;
    function fit() {
        const height = viewport?.height ?? window.innerHeight;
        const bottom = Math.max(0, window.innerHeight - height - (viewport?.offsetTop ?? 0));
        d.style.setProperty('--comment-viewport', `${height}px`);
        d.style.setProperty('--comment-bottom', `${bottom}px`);
        sizeInput();
    }
    function sizeInput() {
        input.style.height = 'auto';
        input.style.height = `${input.scrollHeight}px`;
    }
    function syncEditor() {
        const placeholder = editing ? 'Edit your comment...' : draft.reply ? 'Write a reply...' : 'Add a comment...';
        input.placeholder = placeholder;
        input.setAttribute('aria-label', placeholder);
        context.hidden = !editing && !draft.reply;
        context.querySelector('span').textContent = editing ? 'Editing comment' : draft.reply ? `Replying to ${draft.reply.name}` : '';
        input.readOnly = saving;
        send.disabled = saving || !input.value.trim();
        send.setAttribute('aria-label', editing ? 'Save changes' : draft.reply ? 'Send reply' : 'Send comment');
        sizeInput();
    }
    function message(text) {
        error.textContent = text;
        error.hidden = !text;
    }
    function refreshCount(refresh = false) {
        const pending = source.total(refresh);
        pendingTotal = pending;
        void pending.then((total) => {
            if (pendingTotal !== pending)
                return;
            headingCount.textContent = String(total);
            pp679Comments();
        }, () => { });
    }
    function getThread(id) {
        let thread = threads.get(id);
        if (!thread) {
            thread = { rows: [], more: true, expanded: false };
            threads.set(id, thread);
        }
        return thread;
    }
    async function refreshThread(id) {
        try {
            getThread(id).count = await source.replyCount(id);
            paint();
        }
        catch {
            // The thread can still be opened if the count request fails.
        }
    }
    function name(comment) {
        return authors.get(comment.authorId)?.displayName || (comment.authorId === uid ? pp64profile().name : 'Player');
    }
    function loadAuthors(rows) {
        if (local)
            return;
        const ids = new Set(rows.filter((comment) => !comment.deleted)
            .flatMap((comment) => [comment.authorId, comment.replyToAuthorId]));
        for (const id of ids) {
            if (!id || authors.has(id) || pendingProfiles.has(id))
                continue;
            pendingProfiles.add(id);
            void profile(id).then((author) => {
                authors.set(id, author);
                pendingProfiles.delete(id);
                paint();
            });
        }
    }
    function markup(comment) {
        const id = esc(comment.id);
        const author = name(comment);
        const profileLabel = esc(`Open ${author}'s profile`);
        const thread = !comment.parentId ? getThread(comment.id) : undefined;
        if (comment.deleted && thread?.count === 0)
            return '';
        return `<article class="commentRow${comment.id === newRow ? ' commentNew' : ''}" data-comment-id="${id}">
      ${comment.deleted ? '<span></span>' : `<button type="button" class="commentAvatar" data-comment-action="profile" aria-label="${profileLabel}">${local ? pp64avatar(pp64profile()) : pp651Avatar(authors.get(comment.authorId) || {})}</button>`}
      <div class="commentBody">
        ${comment.deleted ? '<p class="commentMuted">Comment deleted</p>' : `
          <div class="commentMeta">
            <button type="button" data-comment-action="profile" aria-label="${profileLabel}"><strong>${esc(author)}</strong></button>
            <small>${esc(ago(comment))}</small>
            ${comment.authorId === uid ? `<div class="commentManage">
              <button type="button" data-comment-action="menu" aria-label="Comment actions" aria-expanded="${menu === comment.id}">⋯</button>
              ${menu === comment.id ? `<div class="commentMenu">${button('edit', 'Edit')}${button('delete', 'Delete')}</div>` : ''}
            </div>` : ''}
          </div>
          <p>${comment.replyToAuthorId ? `<span class="commentMention">@${esc(authors.get(comment.replyToAuthorId)?.displayName || 'Player')} </span>` : ''}${esc(comment.text)}</p>
          ${button('reply', 'Reply')}
        `}
        ${thread && (thread.count !== 0 || thread.expanded) ? `
          <button type="button" data-comment-action="thread" aria-expanded="${thread.expanded}">${thread.expanded
            ? 'Hide replies'
            : thread.count === undefined ? 'View replies' : `View ${thread.count} ${thread.count === 1 ? 'reply' : 'replies'}`}</button>
          ${thread.expanded ? `<div class="commentReplies">${pageMarkup(thread, 'more-replies', 'No replies yet.')}</div>` : ''}
        ` : ''}
      </div>
    </article>`;
    }
    function pageMarkup(page, action, empty) {
        return page.rows.map(markup).join('') + (page.loading
            ? '<p class="commentMuted" role="status">Loading…</p>'
            : page.failed
                ? `<p class="commentMuted" role="status">Couldn’t load comments. ${button(action, 'Try again')}</p>`
                : page.more ? button(action, 'Load more') : !page.rows.length || page.rows.every((comment) => comment.deleted && threads.get(comment.id)?.count === 0)
                    ? `<p class="commentMuted">${empty}</p>` : '');
    }
    function paint() {
        if (!d.open)
            return;
        const html = pageMarkup(top, 'more', 'No comments yet.');
        if (list.dataset.rendered === html)
            return;
        const focused = document.activeElement;
        const action = focused instanceof HTMLElement ? focused.dataset.commentAction : undefined;
        const id = focused?.closest('[data-comment-id]')?.dataset.commentId;
        list.dataset.rendered = html;
        list.innerHTML = html;
        if (action && list.contains(focused) === false) {
            const matches = [...list.querySelectorAll(`[data-comment-action="${CSS.escape(action)}"]`)];
            matches.find((candidate) => candidate.closest('[data-comment-id]')?.dataset.commentId === id)?.focus({ preventScroll: true });
        }
    }
    function sortReplies(thread) {
        const time = (comment) => comment.createdAt?.toMillis() ?? comment.localTime ?? 0;
        thread.rows.sort((a, b) => time(a) - time(b) || (a.id < b.id ? -1 : 1));
    }
    async function load(page, parentId) {
        if (page.loading || !page.more)
            return;
        page.loading = true;
        page.failed = false;
        paint();
        try {
            const { rows, more, cursor } = await source.page(parentId, page.cursor);
            if (!d.open)
                return;
            const known = new Set(page.rows.map((comment) => comment.id));
            page.rows.push(...rows.filter((comment) => !known.has(comment.id)));
            page.cursor = cursor ?? page.cursor;
            page.more = more;
            if (parentId)
                sortReplies(page);
            loadAuthors(rows);
            if (!parentId)
                for (const comment of rows)
                    void refreshThread(comment.id);
        }
        catch {
            page.failed = true;
        }
        finally {
            page.loading = false;
            paint();
        }
    }
    const click = async (event) => {
        const control = event.target.closest('[data-comment-action]');
        const action = control?.dataset.commentAction;
        if (action === 'close' && !saving)
            return d.close();
        if (action === 'more')
            return load(top);
        if (action === 'cancel' && !saving) {
            editing = undefined;
            draft.reply = undefined;
            draftStore(key, draft);
            input.value = draft.text;
            message('');
            syncEditor();
            return;
        }
        const id = control?.closest('[data-comment-id]')?.dataset.commentId;
        const comment = top.rows.find((item) => item.id === id) ||
            [...threads.values()].flatMap((thread) => thread.rows).find((item) => item.id === id);
        if (!comment) {
            if (menu) {
                menu = undefined;
                paint();
            }
            return;
        }
        const parentId = comment.parentId || comment.id;
        const thread = getThread(parentId);
        if (action === 'profile' && !saving) {
            d.close();
            if (local) {
                navigation.page = 'profile';
                render();
                window.scrollTo(0, 0);
            }
            else {
                await pp651Open(comment.authorId);
            }
        }
        else if (action === 'thread') {
            thread.expanded = !thread.expanded;
            if (thread.expanded && !thread.cursor)
                void load(thread, parentId);
            paint();
        }
        else if (action === 'more-replies') {
            await load(thread, parentId);
        }
        else if (action === 'menu') {
            menu = menu === comment.id ? undefined : comment.id;
            paint();
        }
        else if (action === 'reply' && !saving) {
            editing = undefined;
            draft.reply = { parentId, name: name(comment), ...(comment.parentId ? { replyId: comment.id, authorId: comment.authorId } : {}) };
            draftStore(key, draft);
            input.value = draft.text;
            message('');
            syncEditor();
            input.focus();
        }
        else if (action === 'edit' && !saving && comment.authorId === uid) {
            menu = undefined;
            editing = comment;
            input.value = comment.text;
            message('');
            syncEditor();
            paint();
            input.focus();
        }
        else if (action === 'delete' && !saving && comment.authorId === uid) {
            if (!await designConfirm('Delete this comment?', 'This action can’t be undone.', 'Delete comment', true) ||
                !d.open || saving || (local ? scope || 'local' : scope) !== uid || comment.deleted)
                return;
            saving = true;
            menu = undefined;
            paint();
            syncEditor();
            message('');
            try {
                await source.remove(comment);
                if (comment.parentId) {
                    thread.rows = thread.rows.filter((item) => item.id !== comment.id);
                    void refreshThread(parentId);
                }
                else {
                    comment.text = '';
                    comment.deleted = true;
                }
                if (editing?.id === comment.id) {
                    editing = undefined;
                    input.value = draft.text;
                }
                previews.delete(key);
                refreshCount(true);
            }
            catch {
                message('Couldn’t delete the comment. Try again.');
            }
            finally {
                saving = false;
                syncEditor();
                paint();
            }
        }
    };
    form.oninput = () => {
        if (!editing) {
            draft.text = input.value;
            draftStore(key, draft);
        }
        syncEditor();
    };
    form.onsubmit = async (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text || saving || (!local && scope !== uid))
            return;
        saving = true;
        message('');
        syncEditor();
        try {
            if (editing) {
                await source.edit(editing, text);
                editing.text = text;
                editing = undefined;
            }
            else {
                const target = draft.reply;
                const comment = await source.add(text, target);
                if (!local && scope) {
                    const post = [...pp656Posts.values()].find(item => pp672PostKey(item) === key);
                    const signal = outgoingCommentSignal(scope, key, post?.authorId, comment, comment.localTime || Date.now());
                    if (signal)
                        void recordAchievementActivity(signal);
                }
                newRow = comment.id;
                loadAuthors([comment]);
                if (target) {
                    const thread = getThread(target.parentId);
                    thread.expanded = true;
                    if (!thread.cursor)
                        await load(thread, target.parentId);
                    if (!thread.rows.some((item) => item.id === comment.id))
                        thread.rows.push(comment);
                    sortReplies(thread);
                    void refreshThread(target.parentId);
                }
                else {
                    top.rows.unshift(comment);
                    getThread(comment.id).count = 0;
                    list.scrollTop = 0;
                }
                draft = draftStore(key, { text: '' });
                refreshCount(true);
            }
            previews.delete(key);
            input.value = draft.text;
            paint();
            if (newRow) {
                list.querySelector(`[data-comment-id="${CSS.escape(newRow)}"]`)?.scrollIntoView({ block: 'nearest' });
                newRow = undefined;
            }
        }
        catch {
            message('Couldn’t save your comment. Try again.');
        }
        finally {
            saving = false;
            syncEditor();
        }
    };
    d.addEventListener('click', click);
    d.addEventListener('cancel', (event) => { if (saving)
        event.preventDefault(); });
    d.addEventListener('close', () => {
        open.delete(key);
        viewport?.removeEventListener('resize', fit);
        viewport?.removeEventListener('scroll', fit);
        pp679Comments();
    }, { once: true });
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    input.value = draft.text;
    syncEditor();
    fit();
    pp679Comments();
    refreshCount();
    void load(top);
}
export function initializeComments() {
    community.openComments = (key) => {
        if (!scope)
            return community.requireAccount?.();
        if (!key || !publicFeed) {
            alert('This post is not synced yet.');
            return;
        }
        showComments(key, scope, remoteSource(key, scope));
    };
}

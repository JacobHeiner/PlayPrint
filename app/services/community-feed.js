import { friendsOrder, newest, popularOrder, reviewWeek } from '../domain/feed-order.js';
import { activityPost, ReviewPager } from './review-feeds.js';
import { clearViewedFeedHighlights, pulseFeedReviews, unseenForPulse } from '../ui/feed-highlights.js';
import { errorCode } from './firebase-types.js';
import { groups, score } from '../domain/scoring.js';
import { gate, scope } from './auth.js';
import { canonical, catalog, demoGames, gameFor, gameKey } from './catalog.js';
import { pp654Cover } from '../ui/game-artwork.js';
import { pp660Search, pp661Rows } from '../ui/game-search.js';
import { readPref, writePref } from './preferences.js';
import { db, fs, pp651Refresh, pp651SearchRun, pp652SearchSafe, profileConnection, socialState, } from './profiles.js';
import { pp672Watch, pp677PickerInit } from './reactions.js';
import { community, session } from './runtime.js';
import { navigation } from '../state/navigation.js';
import { persist, reviewLibrary } from '../state/review-library.js';
import { pp655Tab } from '../ui/activity.js';
import { gameResults, pp669Rail, pp669Recommendations } from '../ui/discovery.js';
import { esc } from '../ui/dom.js';
import { pp656Card, pp667Breakdown } from '../ui/feed.js';
import { pp645id } from '../ui/journal.js';
import { pp64events, pp64profile, pp64word } from '../ui/profile.js';
import { render } from '../ui/shell.js';
import { v6game } from '../ui/tier-lists.js';
const exploreOptions = [
    ['Most awarded', '<path d="M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 13v5m-5 3h10m-8-3h6"/>'],
    ['Trending', '<path d="M12 2c2 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-6 4-8 0 4 2 4 2 4s3-4 1-9z"/>'],
    ['Best music', '<path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>'],
    ['Best story', '<path d="M12 5v16M3 3c4 0 6 0 9 2 3-2 5-2 9-2v16c-4 0-6 0-9 2-3-2-5-2-9-2z"/>'],
    ['Hidden gems', '<path d="M3 8l4-5h10l4 5-9 13zM3 8h18M7 3l5 18 5-18"/>']
];
function exploreMarkup() {
    return '<h3>Explore</h3><div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px">' + exploreOptions.map(([label, svg], i) => '<button data-explore="' + i + '" style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 0;background:none;border:0;box-shadow:none;color:inherit;font-size:11px;line-height:1.2"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg><span>' + label + '</span></button>').join('') + '</div><div data-explore-results></div>';
}
function exploreResults(index) {
    const games = new Map();
    for (const x of feedRows) {
        if (x.type !== 'review' || !x.gameId || !x.authorId)
            continue;
        if (!games.has(x.gameId))
            games.set(x.gameId, new Map());
        const users = games.get(x.gameId), old = users.get(x.authorId);
        if (!old || x.time > old.time)
            users.set(x.authorId, x);
    }
    const category = index === 2 ? 'Music' : 'Story';
    const gi = groups.findIndex(g => g.items.includes(category)), ji = groups[gi]?.items.indexOf(category);
    const rows = [];
    for (const [id, users] of games) {
        const posts = [...users.values()], n = posts.length;
        const awards = posts.reduce((sum, x) => sum + (Number(x.breakdown?.bonus) || 0), 0);
        const scores = posts.map(x => x.breakdown?.groups?.[gi]?.items?.[ji]).filter((v) => typeof v === 'number' && Number.isFinite(v));
        const overall = posts.map(x => x.score).filter((v) => typeof v === 'number' && Number.isFinite(v));
        let value = index === 0 ? awards : index === 1 ? posts.filter(x => x.time >= Date.now() - 30 * 86400000).length : index === 4 ? (n <= 5 && overall.length ? overall.reduce((a, b) => a + b, 0) / overall.length : 0) : (scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0);
        if (value > 0)
            rows.push({ id, name: posts[0].name || v6game(id).name, value, n });
    }
    return rows.sort((a, b) => b.value - a.value || b.n - a.n).slice(0, 30);
}
let sharedGames;
export let publicFeed;
let reviewRanks;
let feedRows = [];
let gameReady = false;
export function pp652GameSearch(el) {
    watchDiscoveryActivity();
    const input = document.querySelector('#pp651query'), q = input?.value.trim() || '';
    if (!q) {
        const row = (title, posts) => {
            let counts = new Map();
            for (const x of posts) {
                if (!x.gameId)
                    continue;
                let a = counts.get(x.gameId) || new Set();
                a.add(x.authorId);
                counts.set(x.gameId, a);
            }
            let ids = [...counts]
                .sort((a, b) => b[1].size - a[1].size)
                .map((x) => x[0])
                .filter((id) => catalog.some((g) => g.id === id));
            return ('<h3>' +
                title +
                '</h3><div class="pp662rail">' +
                ids
                    .map((id) => '<button data-652gameview="' +
                    esc(id) +
                    '" aria-label="' +
                    esc(v6game(id).name) +
                    '">' +
                    pp654Cover(id) +
                    '</button>')
                    .join('') +
                '</div>' +
                (!ids.length ? '<p class="muted">No game activity with available artwork yet.</p>' : ''));
        };
        el.innerHTML =
            row('Popular with friends', feedRows.filter((x) => socialState.following.has(x.authorId))) +
                pp669Rail('Games you might like', pp669Recommendations(), 'data-652gameview', 'Rate games or add favorites to discover similar games as genre data becomes available.') + exploreMarkup();
        el.querySelectorAll('[data-explore]').forEach(button => button.addEventListener('click', () => {
            const i = Number(button.dataset.explore);
            const target = el.querySelector('[data-explore-results]');
            target.innerHTML = '<h3>' + exploreOptions[i][0] + '</h3>' + pp661Rows(exploreResults(i), 'data-652gameview', true);
        }));
    }
    pp660Search(input, el, (rows) => {
        el.innerHTML = pp661Rows(rows, 'data-652gameview', true);
    });
}
export async function pp652Add(n, done) {
    if (!scope) {
        gate('Sign in to add games');
        return;
    }
    if (!sharedGames || !gameReady) {
        alert('Shared game catalog unavailable. Try again after connecting.');
        return;
    }
    n = n.trim().slice(0, 160);
    if (!n)
        return;
    try {
        const key = 'custom:' + canonical(n), id = encodeURIComponent(key), ref = fs.doc(sharedGames, id);
        const item = await fs.runTransaction(db, async (t) => {
            const snap = await t.get(ref);
            if (snap.exists())
                return snap.data();
            const v = { id: key, name: n, searchName: canonical(n), createdBy: scope };
            t.set(ref, v);
            return v;
        });
        if (!gameFor(item.name)) {
            catalog.push({ id: item.id, name: item.name });
            demoGames.push(item.name);
        }
        done?.();
    }
    catch (e) {
        alert('Unable to add game to shared catalog. Check Firestore rules.');
    }
}
const caches = new Map();
const arrivals = new Map();
const accepted = new Map();
let friendKey = '';
let contentObserver;
let applying = false;
function cacheFor(tab) {
    if (tab === 'Friends') {
        const key = JSON.stringify([...socialState.following].sort());
        if (key !== friendKey) {
            friendKey = key;
            caches.delete(tab);
        }
    }
    if (!caches.has(tab)) {
        caches.set(tab, { pager: new ReviewPager(tab, fs, publicFeed, reviewRanks, scope, socialState.following),
            rows: new Map(), loading: false,
            loaded: false, more: true, error: false });
    }
    return caches.get(tab);
}
function newReviews(tab, cache) {
    return [...arrivals.values()].filter(row => {
        const id = row.postId;
        return !cache.rows.has(id) && !accepted.get(tab)?.has(id) &&
            (tab !== 'Friends' || socialState.following.has(row.authorId)) &&
            (tab !== 'Popular' || row.time >= Date.now() - reviewWeek);
    });
}
function paintReviewButton(tab, cache) {
    const button = document.querySelector('[data-feed-new]');
    if (!button)
        return;
    const count = cache.loaded && !applying ? newReviews(tab, cache).length : 0;
    button.toggleAttribute('aria-busy', cache.loading);
    button.disabled = cache.loading;
    button.hidden = !count;
    if (count)
        button.textContent = count + (count === 1 ? ' new review available' : ' new reviews available');
}
async function loadFeedPage(tab, cache) {
    if (!publicFeed || cache.loading || !cache.more)
        return;
    cache.loading = true;
    cache.error = false;
    if (pp655Tab === tab)
        paintReviewButton(tab, cache);
    try {
        cache.more = await cache.pager.page(cache.rows, row => {
            if (cache.loaded && arrivals.has(row.postId) && !accepted.get(tab)?.has(row.postId)) {
                return false;
            }
            return true;
        });
        cache.loaded = true;
    }
    catch (error) {
        console.warn('Review feed page', tab, error);
        cache.error = true;
        if (tab === 'Friends')
            watchDiscoveryActivity();
    }
    finally {
        cache.loading = false;
        if (pp655Tab === tab && caches.get(tab) === cache)
            pp652FeedRender();
    }
}
export function pp652FeedRender() {
    const el = document.querySelector('#pp652feed');
    if (!el || !publicFeed)
        return;
    const tab = pp655Tab;
    const cache = cacheFor(tab);
    const rows = [...cache.rows.values()];
    const divider = '<hr class="feed-divider">';
    let cards;
    if (tab === 'Friends') {
        // Keep a recent sample available while the Friends index is being built.
        const fallback = cache.error && !rows.length;
        const source = fallback ? feedRows.filter(row => row.type === 'review' &&
            row.authorId !== scope && socialState.following.has(row.authorId)).slice(0, 20) : rows;
        const { latest, older } = friendsOrder(source);
        const own = reviewLibrary.library.reduce((recent, review) => !recent || review.saved > recent.saved ? review : recent, undefined);
        const ownCard = own && pp656Card({ ...own, type: 'review', time: own.saved, displayName: pp64profile().name,
            authorId: scope || undefined, postId: scope ? encodeURIComponent(scope + ':review:' + own.id) : undefined,
            local: true, gameId: gameKey(own), score: score(own) });
        cards = latest.map(row => pp656Card(row)).join('') +
            (ownCard ? (latest.length ? divider : '') + ownCard : '') +
            (older.length && (fallback || cache.pager.friendHeadsDone) ? divider + older.map(row => pp656Card(row)).join('') : '');
    }
    else {
        cards = rows.sort(tab === 'Global' ? newest : popularOrder(cache.pager.cutoff))
            .map(row => pp656Card(row)).join('');
    }
    const message = !cache.loaded ? 'Connecting to community…' :
        tab === 'Friends' ? 'Follow users to see their reviews here.' : 'No public reviews yet.';
    const html = (cards || '<p class="muted">' + message + '</p>') +
        (cache.error ? '<p class="muted">Couldn’t load reviews.</p><button data-feed-page>Try again</button>' :
            cache.more && cache.loaded ? '<button class="feed-next-page" data-feed-page>Load more reviews</button>' : '');
    if (el.dataset.feedMarkup !== html) {
        el.innerHTML = html;
        el.dataset.feedMarkup = html;
        contentObserver?.disconnect();
        const sentinel = el.querySelector('[data-feed-page]');
        if (sentinel && !cache.error) {
            contentObserver ??= new IntersectionObserver(entries => {
                for (const entry of entries) {
                    if (entry.isIntersecting && entry.target.isConnected && !applying) {
                        const active = pp655Tab;
                        void loadFeedPage(active, cacheFor(active));
                    }
                }
            }, { rootMargin: '0px 0px 180px 0px' });
            contentObserver.observe(sentinel);
        }
    }
    paintReviewButton(tab, cache);
    pp651Refresh();
    if (!cache.loaded && !cache.error)
        void loadFeedPage(tab, cache);
}
function watchNewReviews() {
    const started = fs.Timestamp.now();
    let cursor;
    let busy = false;
    const probe = async () => {
        if (busy || document.hidden || navigation.page !== 'home')
            return;
        busy = true;
        try {
            let size;
            do {
                const position = cursor ? fs.startAfter(cursor) : fs.startAfter(started);
                const snapshot = await fs.getDocsFromServer(fs.query(reviewRanks, fs.orderBy('indexedAt', 'asc'), position, fs.limit(30)));
                size = snapshot.size;
                await Promise.all(snapshot.docs.filter(doc => doc.data().authorId !== scope && doc.data().publishedAt.toMillis() >= started.toMillis()).map(async (rank) => {
                    const doc = await fs.getDoc(fs.doc(publicFeed, rank.id));
                    if (doc.exists() && doc.data().type === 'review') {
                        arrivals.set(rank.id, { ...activityPost(doc), time: rank.data().time, feedLikes: rank.data().likes });
                    }
                }));
                cursor = snapshot.docs.at(-1) ?? cursor;
            } while (size === 30 && !document.hidden && navigation.page === 'home');
            const active = pp655Tab;
            paintReviewButton(active, cacheFor(active));
        }
        catch (error) {
            console.warn('New reviews check', error);
        }
        finally {
            busy = false;
        }
    };
    window.setInterval(probe, 15000);
    document.addEventListener('visibilitychange', probe);
    window.addEventListener('online', probe);
}
async function scrollToFeedTop(tab, list) {
    const start = window.scrollY;
    if (!start || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
    }
    await new Promise(resolve => {
        const begun = performance.now();
        const step = (now) => {
            if (!list.isConnected || tab !== pp655Tab)
                return resolve();
            const t = Math.min(1, (now - begun) / 500);
            window.scrollTo({ top: start * (1 + Math.cos(Math.PI * t)) / 2, behavior: 'instant' });
            if (t < 1)
                requestAnimationFrame(step);
            else
                resolve();
        };
        requestAnimationFrame(step);
    });
}
async function applyNewReviews() {
    const tab = pp655Tab;
    const cache = cacheFor(tab);
    const list = document.getElementById('pp652feed');
    const updates = newReviews(tab, cache);
    if (!list || !updates.length || applying || cache.loading)
        return;
    applying = true;
    paintReviewButton(tab, cache);
    const fading = clearViewedFeedHighlights();
    const pulse = unseenForPulse(updates);
    if (!accepted.has(tab))
        accepted.set(tab, new Set());
    for (const row of updates) {
        accepted.get(tab).add(row.postId);
        cache.rows.set(row.postId, row);
    }
    try {
        if (fading.length)
            await Promise.allSettled(fading.map(animation => animation.finished));
        if (pp655Tab !== tab || navigation.page !== 'home')
            return;
        const activeList = document.getElementById('pp652feed');
        if (!activeList)
            return;
        pp652FeedRender();
        await scrollToFeedTop(tab, activeList);
        if (activeList.isConnected && pp655Tab === tab)
            pulseFeedReviews(activeList, pulse);
    }
    finally {
        applying = false;
        const active = pp655Tab;
        paintReviewButton(active, cacheFor(active));
    }
}
let feedTimer;
let feedBusy = false;
let feedAgain = false;
export function pp652Schedule() {
    clearTimeout(feedTimer);
    feedTimer = setTimeout(pp652Publish, 800);
}
let pp674Retries = 0;
function pp674Notice(errors) {
    let el = document.getElementById('pp674notice');
    if (!el) {
        el = document.createElement('div');
        el.id = 'pp674notice';
        el.setAttribute('role', 'status');
        el.style.cssText =
            'position:fixed;top:12px;left:12px;right:12px;max-width:520px;margin:auto;z-index:150;background:#8b4520;color:white;padding:12px;border-radius:12px;box-shadow:0 3px 12px #0004';
        document.body.append(el);
    }
    el.textContent = 'Saved on your profile. Community sync issues: ';
    const details = document.createElement('div');
    details.style.cssText = 'white-space:pre-wrap;max-height:35vh;overflow:auto;font-size:13px;margin:8px 0';
    details.textContent = errors
        .map((e) => e.operation + ' | ' + e.post + ' | ' + errorCode(e) + (e.breakdown ? ' | ' + e.breakdown : ''))
        .join('\n');
    el.append(details);
    let retry = document.createElement('button');
    retry.textContent = 'Retry';
    retry.onclick = () => {
        pp674Retries = 0;
        pp652Schedule();
    };
    el.append(retry);
    let close = document.createElement('button');
    close.textContent = 'Dismiss';
    close.onclick = () => el.remove();
    el.append(close);
}
async function pp652Publish() {
    if (!scope || !publicFeed)
        return;
    if (feedBusy) {
        feedAgain = true;
        return;
    }
    feedBusy = true;
    try {
        const p = pp64profile(), base = {
            authorId: scope,
            displayName: String(p.name || session.defaultName).slice(0, 80),
            icon: Number(p.icon) || 0,
            color: p.color || '#8265bd',
            iconColor: p.iconColor || '#ffffff',
            ringColor: p.ringColor || p.color || '#8265bd',
        };
        const rows = [
            ...reviewLibrary.library.map((x) => ({
                id: 'review:' + x.id,
                type: 'review',
                name: x.name,
                time: x.saved,
                score: score(x),
                note: String(x.note || '').slice(0, 5000),
                action: 'posted a review',
                breakdown: pp667Breakdown(x),
                gameId: gameKey(x),
            })),
            ...pp64events().map((x) => ({
                id: pp645id(x),
                type: 'status',
                name: x.name,
                time: x.time,
                score: 0,
                note: String(x.note || '').slice(0, 5000),
                action: pp64word(x),
                gameId: x.gameId,
            })),
        ];
        let failures = [];
        for (const id of readPref('playprint.deletedReviewIds', [])) {
            try {
                const ref = fs.doc(publicFeed, encodeURIComponent(scope + ':review:' + id));
                const existing = await fs.getDocFromServer(ref);
                if (existing.exists()) {
                    try {
                        await fs.deleteDoc(ref);
                    }
                    catch (e) {
                        if (errorCode(e) !== 'permission-denied' || (await fs.getDocFromServer(ref)).exists())
                            throw e;
                    }
                }
                writePref('playprint.deletedReviewIds', readPref('playprint.deletedReviewIds', []).filter((pending) => pending !== id));
            }
            catch (e) {
                failures.push({ code: errorCode(e) || 'unknown', operation: 'delete', post: String(id) });
            }
        }
        for (const x of rows.sort((a, b) => b.time - a.time)) {
            const { id, ...v } = x;
            if (!Number.isFinite(v.time) || !Number.isFinite(v.score))
                continue;
            const ref = fs.doc(publicFeed, encodeURIComponent(scope + ':' + id)), payload = {
                ...base,
                ...v,
                name: String(v.name).slice(0, 160),
                gameId: String(v.gameId || '').slice(0, 300),
            };
            let operation = 'publish (create or update)', breakdownResult = payload.breakdown ? 'included' : 'not included';
            try {
                const existing = await fs.getDocFromServer(ref);
                operation = existing.exists() ? 'update' : 'create';
                await fs.setDoc(ref, payload);
            }
            catch (e) {
                if (errorCode(e) === 'permission-denied' && payload.breakdown) {
                    try {
                        const { breakdown, ...basic } = payload;
                        await fs.setDoc(ref, basic, { merge: true });
                        console.warn('Community post published without new breakdown', v.name, id);
                        continue;
                    }
                    catch (err) {
                        breakdownResult = 'rejected both with and without breakdown';
                        e = err;
                    }
                }
                failures.push({
                    code: errorCode(e) || 'unknown',
                    operation,
                    post: v.name + ' (' + v.type + ', ' + id + ')',
                    breakdown: breakdownResult,
                });
            }
        }
        if (failures.length) {
            pp674Notice(failures);
            if (failures.some((c) => ['unavailable', 'deadline-exceeded', 'aborted'].includes(c.code)) &&
                pp674Retries < 3) {
                pp674Retries++;
                setTimeout(pp652Schedule, 5000 * pp674Retries);
            }
        }
        else {
            pp674Retries = 0;
            document.getElementById('pp674notice')?.remove();
        }
    }
    catch (e) {
        console.warn('Public activity sync failed', errorCode(e));
        pp674Notice([{ code: errorCode(e) || 'unknown', operation: 'prepare sync', post: 'Unknown' }]);
    }
    finally {
        feedBusy = false;
        if (feedAgain) {
            feedAgain = false;
            pp652Schedule();
        }
    }
}
let discoveryWatching = false;
function watchDiscoveryActivity() {
    if (discoveryWatching || !publicFeed)
        return;
    discoveryWatching = true;
    fs.onSnapshot(fs.query(publicFeed, fs.orderBy('time', 'desc'), fs.limit(100)), (snap) => {
        feedRows = snap.docs.map((d) => ({ ...d.data(), postId: d.id }));
        if (pp655Tab === 'Friends' && caches.get('Friends')?.error)
            pp652FeedRender();
        if (profileConnection.activeTab === 'Games' &&
            !document.querySelector('#pp651query')?.value &&
            document.querySelector('#pp651results'))
            pp651SearchRun();
    }, error => {
        discoveryWatching = false;
        console.warn('Discovery activity unavailable', error);
    });
}
export function pp652Init() {
    pp677PickerInit();
    sharedGames = fs.collection(db, 'apps', 'playprint', 'games');
    publicFeed = fs.collection(db, 'apps', 'playprint', 'activity');
    reviewRanks = fs.collection(db, 'apps', 'playprint', 'reviewRanks');
    let reactionFrame = 0;
    new MutationObserver(() => {
        if (!reactionFrame)
            reactionFrame = requestAnimationFrame(() => {
                reactionFrame = 0;
                pp672Watch();
            });
    }).observe(document.body, { childList: true, subtree: true });
    pp672Watch();
    fs.onSnapshot(sharedGames, (snap) => {
        gameReady = true;
        for (const d of snap.docs) {
            const v = d.data();
            if (typeof v.title === 'string' && typeof v.name !== 'string') {
                v.name = v.title;
                v.id = 'custom:' + canonical(v.title);
            }
            if (typeof v.name === 'string' && typeof v.id === 'string' && !gameFor(v.name)) {
                catalog.push({ id: v.id, name: v.name });
                demoGames.push(v.name);
            }
        }
        const el = document.querySelector('#gameresults');
        if (el)
            el.innerHTML = gameResults(document.querySelector('#gamesearch')?.value || '');
        if (profileConnection.activeTab === 'Games' && document.querySelector('#pp651results'))
            pp652SearchSafe();
    }, () => {
        gameReady = false;
    });
    watchNewReviews();
    pp652FeedRender();
    if (scope)
        pp652Schedule();
}
export function registerSharedCatalog() {
    community.addGame = pp652Add;
}
export function attachFeedSyncAndDelete() {
    community.requireAccount = () => gate('Sign in to continue');
    document.addEventListener('click', event => {
        const target = event.target;
        if (target.closest('[data-feed-new]'))
            void applyNewReviews();
        if (target.closest('[data-feed-page]')) {
            const tab = pp655Tab;
            void loadFeedPage(tab, cacheFor(tab));
        }
    });
    document.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-664delete]');
        if (!b)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const id = b.dataset['664delete'];
        const key = decodeURIComponent(id);
        const ownPrefix = scope + ':review:';
        const post = key.startsWith(ownPrefix) ? { postId: id, authorId: scope, type: 'review' } : undefined;
        if (!scope || !post || post.authorId !== scope || post.type !== 'review')
            return;
        if (!confirm('Permanently delete this review from PlayPrint?'))
            return;
        b.disabled = true;
        try {
            const prefix = scope + ':review:', key = decodeURIComponent(post.postId);
            if (key.startsWith(prefix)) {
                const id = key.slice(prefix.length);
                writePref('playprint.deletedReviewIds', [
                    ...new Set([...readPref('playprint.deletedReviewIds', []), id]),
                ]);
                reviewLibrary.library = reviewLibrary.library.filter((x) => x.id !== id);
                persist();
            }
            await fs.deleteDoc(fs.doc(publicFeed, post.postId));
            feedRows = feedRows.filter((x) => x.postId !== post.postId);
            if (navigation.page === 'feedreview') {
                navigation.page = 'home';
                render();
            }
            else
                pp652FeedRender();
        }
        catch {
            alert('Unable to delete review. Check your connection and Firestore permissions.');
        }
        finally {
            b.disabled = false;
        }
    }, true);
    community.scheduleFeedSync = () => pp652Schedule();
}

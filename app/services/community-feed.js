import { activitySectionRef, activityVisibilityAvailable, activityVisibilitySignal, readActivityAudience, readProtectedActivity } from './activity-visibility.js';
import { invalidateGameReviews } from './game-reviews.js';
import { pp654Community } from '../ui/game-community.js';
import { applyActivityChange, deletedKey, deletedStatusKey, eventsKey, receiptKey, reviewsKey } from './activity-sync.js';
import { friendsPlayingNow } from '../domain/home-playing.js';
import { additionalFriendReviews, filterUnseenAdditionalReviews, friendsOrder, globalRecentReviews, newest } from '../domain/feed-order.js';
import { activityPost, isFriendFeedPost, popularActivitySampleSize, ReviewPager } from './review-feeds.js';
import { clearViewedFeedHighlights, isUnseenReview, pulseFeedReviews, unseenForPulse } from '../ui/feed-highlights.js';
import { errorCode } from './firebase-types.js';
import { calculatedScore, personalAdjustment, score } from '../domain/scoring.js';
import { auth, gate, scope } from './auth.js';
import { canonical, catalog, gameFor, gameKey, pp660Register } from './catalog.js';
import { pp654Cover } from '../ui/game-artwork.js';
import { pp660Search, pp661Rows } from '../ui/game-search.js';
import { readPref, writePref } from './preferences.js';
import { db, fs, pp651Refresh, pp651SearchRun, profileConnection, publicDisplayName, socialState, } from './profiles.js';
import { pp672Watch, pp677PickerInit } from './reactions.js';
import { community, session } from './runtime.js';
import { navigation } from '../state/navigation.js';
import { persist, reviewLibrary } from '../state/review-library.js';
import { activityView } from '../ui/activity.js';
import { recommendationRail } from '../ui/discovery.js';
import { cartridgeLoading, replaceLoadingContent } from '../ui/cartridge-loading.js';
import { personalizedRecommendations } from './recommendation-catalog.js';
import { communityReviewAchievementSignal, friendReviewComparisonSignal } from '../domain/social-achievements.js';
import { recordAchievementActivity } from './achievement-store.js';
import { reviewGameIds } from '../domain/game-reviews.js';
import { categoryOrder, popularSorts, qualifiesForPopularUpdate, reactionOrder } from '../domain/popular-sort.js';
import { rankableReactions } from './review-popularity.js';
import { pp633Icon } from '../ui/icons.js';
import { esc, v61dialog } from '../ui/dom.js';
import { pp656Card, pp667Breakdown } from '../ui/feed.js';
import { pp645id } from '../ui/journal.js';
import { refreshPublicExplore } from '../ui/explore.js';
import { refreshVisibleProfile } from '../ui/public-profile.js';
import { pp64events, pp64profile, pp64word } from '../ui/profile.js';
import { render } from '../ui/shell.js';
import { v6game } from '../ui/tier-lists.js';
let sharedGames;
export let publicFeed;
let feedRows = [];
const friendReviewEvidenceCache = new Map();
/** Read only mutual friends' reviews that their current audience permits. */
export function pp652PermittedFriendReviewsForGame(game, ids = reviewGameIds(game, catalog, canonical)) {
    const uid = scope;
    if (!uid || !db || !fs || !ids.length)
        return Promise.resolve([]);
    const friends = [...socialState.following].filter(friend => friend !== uid && socialState.followers.has(friend)).sort();
    if (!friends.length)
        return Promise.resolve([]);
    const cacheKey = `${uid}:${game.id}:${ids.slice().sort().join(',')}:${friends.join(',')}`;
    const cached = friendReviewEvidenceCache.get(cacheKey);
    if (cached && cached.expires > Date.now())
        return cached.request;
    const request = (async () => {
        const rows = [];
        for (const friend of friends) {
            if (scope !== uid)
                return [];
            try {
                const visibility = await readActivityAudience(fs, db, friend, 'reviews');
                if (visibility.moving || visibility.audience !== 'friends')
                    continue;
                const archive = fs.collection(activitySectionRef(fs, db, friend, 'reviews'), 'posts');
                for (let index = 0; index < ids.length; index += 30) {
                    const snap = await fs.getDocs(fs.query(archive, fs.where('gameId', 'in', ids.slice(index, index + 30))));
                    rows.push(...snap.docs.map(document => ({ ...activityPost(document), postId: document.id }))
                        .filter(post => post.type === 'review' && post.authorId === friend && Number.isFinite(post.score)));
                }
            }
            catch (error) {
                // Firestore rules remain the final authority. A private or unreadable section is skipped.
                if (errorCode(error) !== 'permission-denied')
                    console.warn('Friend review evidence', errorCode(error) || 'unavailable');
            }
        }
        return scope === uid ? rows : [];
    })();
    const entry = { request, expires: Date.now() + 30_000 };
    friendReviewEvidenceCache.set(cacheKey, entry);
    if (friendReviewEvidenceCache.size > 100)
        friendReviewEvidenceCache.delete(friendReviewEvidenceCache.keys().next().value);
    void request.then(() => {
        if (scope !== uid && friendReviewEvidenceCache.get(cacheKey) === entry)
            friendReviewEvidenceCache.delete(cacheKey);
    }, () => { if (friendReviewEvidenceCache.get(cacheKey) === entry)
        friendReviewEvidenceCache.delete(cacheKey); });
    return request;
}
/** Compare a newly established mutual friend against already retained, permitted review records. */
export async function pp652EvaluateFriendReviewComparisons(friendId, retroactive = false) {
    const uid = scope;
    if (!uid || uid === friendId || !db || !fs || !publicFeed ||
        !socialState.following.has(friendId) || !socialState.followers.has(friendId) || !reviewLibrary.library.length)
        return;
    try {
        const visibility = await readActivityAudience(fs, db, friendId, 'reviews');
        if (visibility.moving || visibility.audience === 'private')
            return;
        const remote = visibility.audience === 'public'
            ? (await fs.getDocs(fs.query(publicFeed, fs.where('authorId', '==', friendId)))).docs.map(activityPost)
            : await readProtectedActivity(fs, db, friendId, 'reviews');
        if (scope !== uid)
            return;
        const friendReviews = remote.filter(post => post.type === 'review' && post.authorId === friendId && Number.isFinite(post.score));
        for (const review of reviewLibrary.library) {
            if (scope !== uid)
                return;
            const ownScore = score(review);
            if (ownScore === null)
                continue;
            const gameId = gameKey(review);
            const game = gameFor(gameId) || { id: gameId, name: review.name };
            const aliases = new Set(reviewGameIds(game, catalog, canonical));
            for (const friendReview of friendReviews) {
                if (!aliases.has(friendReview.gameId))
                    continue;
                const signal = friendReviewComparisonSignal(uid, friendId, gameId, review.id, ownScore, friendReview.score, true, Math.max(review.saved, friendReview.time), retroactive);
                if (signal && scope === uid)
                    await recordAchievementActivity(signal);
            }
        }
    }
    catch (error) {
        console.warn('Friend review achievement evaluation', errorCode(error) || 'unavailable');
    }
}
export function pp652GameSearch(el) {
    const input = document.querySelector('#pp651query'), q = input?.value.trim() || '';
    if (!q) {
        watchDiscoveryActivity();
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
        pp652FeedRender();
        el.innerHTML =
            row('Popular games', feedRows.filter(isFriendFeedPost)) +
                recommendationRail(personalizedRecommendations(feedRows, scope || undefined));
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
    if (!sharedGames) {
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
        rememberSharedGame(item);
        done?.();
    }
    catch (e) {
        alert('Unable to add game to shared catalog. Check Firestore rules.');
    }
}
const caches = new Map();
const arrivals = new Map();
let recentActivity = [];
const accepted = new Map();
let friendKey = '';
let contentObserver;
const applying = new Set();
const recentReviewPresentations = new Map();
function cacheFor(tab) {
    if (tab === 'Friends') {
        const key = JSON.stringify([[...socialState.following].sort(), [...socialState.followers].sort()]);
        if (key !== friendKey) {
            friendKey = key;
            caches.delete(tab);
            recentReviewPresentations.delete(tab);
        }
    }
    if (!caches.has(tab)) {
        caches.set(tab, { pager: new ReviewPager(tab, fs, publicFeed, scope, socialState.following, socialState.followers),
            rows: new Map(), loading: false,
            loaded: false, more: true, error: false });
    }
    return caches.get(tab);
}
function activeFeedTab() {
    const list = document.getElementById('pp652feed');
    if (list?.hasAttribute('data-explore-review-list') &&
        (document.querySelector('#pp651query')?.value.trim() ||
            document.querySelector('[data-651tab="Users"].chosen')))
        return;
    return list?.dataset.feedKind;
}
function newReviews(tab, cache) {
    const candidates = tab === 'Popular' ? recentActivity.filter(row => arrivals.has(row.postId)) : arrivals.values();
    const now = Date.now();
    return [...candidates].filter(row => {
        const id = row.postId;
        return !cache.rows.has(id) && !accepted.get(tab)?.has(id) &&
            (tab === 'Friends' ? isFriendFeedPost(row) && socialState.following.has(row.authorId) : row.type === 'review') &&
            (tab !== 'Popular' || qualifiesForPopularUpdate(row, popularSort, now));
    });
}
function paintReviewButton(tab, cache) {
    const button = document.querySelector('[data-feed-new]');
    if (!button || tab !== activeFeedTab())
        return;
    const updates = cache.loaded && !applying.has(tab) ? newReviews(tab, cache) : [];
    const count = updates.length;
    button.toggleAttribute('aria-busy', cache.loading);
    button.disabled = cache.loading;
    button.hidden = !count;
    if (count) {
        const label = updates.some(row => row.type === 'status') ? 'update' : 'review';
        button.textContent = `${count} new ${label}${count === 1 ? '' : 's'} available`;
    }
}
async function loadFeedPage(tab, cache) {
    if (!publicFeed || cache.loading || !cache.more)
        return;
    if (!navigator.onLine) {
        if (!cache.error) {
            cache.error = true;
            pp652FeedRender();
        }
        return;
    }
    cache.loading = true;
    cache.error = false;
    if (activeFeedTab() === tab)
        paintReviewButton(tab, cache);
    try {
        cache.more = await cache.pager.page(cache.rows, row => {
            if (arrivals.has(row.postId) && !accepted.get(tab)?.has(row.postId)) {
                return false;
            }
            return true;
        });
        cache.loaded = true;
    }
    catch (error) {
        console.warn('Review feed page', tab, errorCode(error));
        cache.error = true;
        if (tab === 'Friends')
            watchDiscoveryActivity();
    }
    finally {
        cache.loading = false;
        if (activeFeedTab() === tab && caches.get(tab) === cache)
            pp652FeedRender();
    }
}
let popularSort = 'reactions';
function openPopularSort() {
    const dialog = v61dialog('<h3>Sort popular reviews</h3><div class="popular-sort-grid">' +
        popularSorts.map(({ key, label, icon }) => '<button type="button" data-popular-choice="' + key +
            '" aria-pressed="' + (key === popularSort) + '">' + pp633Icon(icon) + '<span>' + esc(label) +
            '</span></button>').join('') + '</div><form method="dialog" class="popular-sort-actions"><button type="submit" class="primary" data-close>Close</button></form>');
    dialog.setAttribute('aria-label', 'Sort popular reviews');
    dialog.addEventListener('click', event => {
        const choice = event.target.closest('[data-popular-choice]');
        if (!choice)
            return;
        popularSort = choice.dataset.popularChoice;
        dialog.close();
        pp652FeedRender();
        document.querySelector('[data-popular-sort]')?.focus();
    });
}
function recentReviewCards(tab, available) {
    let presentation = recentReviewPresentations.get(tab);
    if (!presentation) {
        presentation = { available, expanded: new Map() };
        recentReviewPresentations.set(tab, presentation);
    }
    presentation.available = available;
    const unseen = filterUnseenAdditionalReviews(available, row => isUnseenReview(row, 'public:' + row.authorId + ':' + row.postId, tab));
    presentation.available = unseen;
    const visibleGroups = new Map([...presentation.expanded].filter(([, rows]) => rows.length));
    return {
        revealedIds: [...visibleGroups.values()].flatMap(rows => rows.map(row => row.postId)),
        card(row) {
            const author = row.authorId;
            const shown = visibleGroups.get(author) ?? [];
            const shownIds = new Set(shown.map(review => review.postId));
            const count = (unseen.get(author) ?? []).filter(review => !shownIds.has(review.postId)).length;
            const shownUnseen = shown.filter(review => isUnseenReview(review, 'public:' + review.authorId + ':' + review.postId, tab)).length;
            const button = count ? '<button type="button" class="feed-more-reviews" data-more-reviews="' +
                esc(author) + '">See ' + count + (count === 1 ? ' more new review from ' : ' more new reviews from ') +
                '<span data-feed-review-author>' + esc(publicDisplayName(row)) + '</span></button>' : '';
            const status = shownUnseen ? '<span class="feed-more-reviews feed-more-reviews-status" aria-live="polite">' +
                shownUnseen + (shownUnseen === 1 ? ' new review from ' : ' new reviews from ') +
                esc(publicDisplayName(row)) + '</span>' : '';
            return pp656Card(row, false, false, button, tab) +
                status +
                (shown.length ? '<div data-revealed-reviews="' + esc(author) + '">' +
                    shown.map(review => pp656Card(review, false, false, '', tab)).join('') + '</div>' : '');
        },
    };
}
export function pp652FeedRender() {
    const el = document.querySelector('#pp652feed');
    if (!el || !publicFeed)
        return;
    const tab = activeFeedTab();
    if (!tab)
        return;
    const cache = cacheFor(tab);
    el.dataset.feedTab = tab;
    const rows = [...cache.rows.values()];
    const divider = '<hr class="feed-divider">';
    let cards;
    if (tab === 'Friends') {
        // Keep a recent sample available while the Friends index is being built.
        const fallback = cache.error && !rows.length;
        const source = fallback ? feedRows.filter(row => isFriendFeedPost(row) &&
            row.authorId !== scope && socialState.following.has(row.authorId)).slice(0, 20) : rows;
        const rail = document.querySelector('[data-home-playing]');
        if (rail) {
            const playing = friendsPlayingNow(source);
            const shelf = playing.length ? '<h2 id="friends-playing-title">Friends are playing now</h2>' +
                '<div class="friends-playing-rail" role="region" aria-labelledby="friends-playing-title" tabindex="0">' +
                playing.map(game => `<button type="button" data-656game="${esc(game.id)}" data-name="${esc(game.name)}" aria-label="Open ${esc(game.name)}, ${game.playerCount} playing">${pp654Cover(game.id, game.name)}<span>${game.playerCount} playing</span></button>`).join('') + '</div>' : '';
            if (rail.innerHTML !== shelf)
                rail.innerHTML = shelf;
            rail.hidden = !shelf;
        }
        const own = reviewLibrary.library.map(review => ({
            ...review, type: 'review', time: review.saved, displayName: pp64profile().name,
            authorId: scope || undefined, postId: scope ? encodeURIComponent(scope + ':review:' + review.id) : review.id,
            local: true, gameId: gameKey(review), score: score(review),
            calculatedScore: calculatedScore(review), personalAdjustment: personalAdjustment(review), finalScore: score(review),
        }));
        const { latest, older } = friendsOrder(source, own, !fallback && cache.more);
        const tail = fallback || cache.pager.friendHeadsDone ? older : [];
        const groupCandidates = tail.length ? tail : older.filter(row => accepted.get(tab)?.has(row.postId));
        const renderReviews = recentReviewCards(tab, additionalFriendReviews(latest, groupCandidates, Date.now()));
        const grouped = new Set(renderReviews.revealedIds);
        const remaining = tail.filter(row => !grouped.has(row.postId));
        const event = scope ? pp64events()[0] : undefined;
        const ownUpdate = event ? [{
                ...event, type: 'status', authorId: scope || undefined, displayName: pp64profile().name,
                postId: encodeURIComponent(scope + ':' + pp645id(event)), action: pp64word(event), local: true,
            }] : [];
        cards = [...latest, ...ownUpdate].sort(newest).map(row => row.local ? pp656Card(row, false, false, '', tab) : renderReviews.card(row)).join('');
        if (remaining.length)
            cards += (latest.length ? divider : '') +
                remaining.map(row => pp656Card(row, false, false, '', tab)).join('');
    }
    else if (tab === 'Global') {
        const { primary, groups } = globalRecentReviews(rows, Date.now());
        cards = primary.map(recentReviewCards(tab, groups).card).join('');
    }
    else {
        const ordered = popularSort === 'reactions' ? rows.sort(reactionOrder) : categoryOrder(rows, popularSort);
        cards = ordered.map(row => pp656Card(row, false, false, '', tab)).join('');
    }
    const message = tab === 'Friends' ? 'Follow players to see their reviews and play updates here.' :
        tab === 'Popular' && popularSort !== 'reactions' ? 'No recent reviews rated this category.' : 'No public reviews yet.';
    const activeSort = popularSorts.find(option => option.key === popularSort) ?? popularSorts[0];
    const sortButton = tab === 'Popular' ?
        '<div class="explore-review-controls" role="group" aria-label="Sort popular reviews">' +
            ['reactions', 'score'].map(choice => `<button type="button" data-popular-quick="${choice}" aria-pressed="${choice === popularSort}">${choice === 'reactions' ? 'Reactions' : 'Score'}</button>`).join('') +
            '<button type="button" class="plain popular-sort-button" data-popular-sort aria-haspopup="dialog">' +
            pp633Icon(activeSort.icon) + '<span>' + (['reactions', 'score'].includes(popularSort) ? 'More sorts' : esc(activeSort.label)) + '</span></button></div>' : '';
    const empty = cards || (!cache.loaded && !cache.error
        ? cartridgeLoading(tab === 'Friends' ? 'Loading friend activity' : 'Loading community reviews')
        : cache.error
            ? '<p class="muted" role="alert">Couldn’t connect to the community.</p>'
            : '<p class="muted">' + message + '</p>');
    const html = sortButton + empty +
        (cache.error ? '<button data-feed-page>Try again</button>' :
            cache.more && cache.loaded ? '<button class="feed-next-page" data-feed-page>' + (tab === 'Friends' ? 'Load more activity' : 'Load more reviews') + '</button>' : '');
    if (el.dataset.feedMarkup !== html) {
        replaceLoadingContent(el, html);
        el.dataset.feedMarkup = html;
        contentObserver?.disconnect();
        const sentinel = el.querySelector('[data-feed-page]');
        if (sentinel && !cache.error) {
            contentObserver ??= new IntersectionObserver(entries => {
                for (const entry of entries) {
                    const active = activeFeedTab();
                    if (active && entry.isIntersecting && entry.target.isConnected && !applying.has(active)) {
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
    const started = Date.now();
    let cursor;
    let busy = false;
    let nextCheck = started + 60000;
    let delay = 60000;
    const probe = async () => {
        if (busy || document.hidden || !navigator.onLine || !activeFeedTab() || Date.now() < nextCheck)
            return;
        busy = true;
        try {
            const position = cursor ? fs.startAfter(cursor) : fs.startAt(started);
            const snapshot = await fs.getDocsFromServer(fs.query(publicFeed, fs.orderBy('time', 'asc'), position, fs.limit(30)));
            const posts = snapshot.docs.map(activityPost);
            recentActivity = [...recentActivity, ...posts].sort(newest).slice(0, popularActivitySampleSize);
            for (const post of posts) {
                if (isFriendFeedPost(post) && post.authorId !== scope)
                    arrivals.set(post.postId, post);
            }
            cursor = snapshot.docs.at(-1) ?? cursor;
            const active = activeFeedTab();
            if (active)
                paintReviewButton(active, cacheFor(active));
            delay = snapshot.size === 30 ? 10000 : 60000;
        }
        catch (error) {
            console.warn('New reviews check', errorCode(error));
            delay = Math.min(Math.max(delay, 60000) * 2, 900000);
        }
        finally {
            nextCheck = Date.now() + delay;
            busy = false;
        }
    };
    window.setInterval(probe, 10000);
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
            if (!list.isConnected || tab !== activeFeedTab())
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
    const tab = activeFeedTab();
    if (!tab)
        return;
    const cache = cacheFor(tab);
    const list = document.getElementById('pp652feed');
    const updates = newReviews(tab, cache);
    if (!list || !updates.length || applying.has(tab) || cache.loading)
        return;
    applying.add(tab);
    paintReviewButton(tab, cache);
    const fading = clearViewedFeedHighlights(tab);
    const pulse = unseenForPulse(updates, tab);
    try {
        const additions = tab === 'Popular' ? await rankableReactions(updates) : updates;
        if (caches.get(tab) !== cache)
            return;
        const acknowledged = accepted.get(tab) ?? new Set();
        accepted.set(tab, acknowledged);
        for (const row of additions) {
            const id = row.postId;
            acknowledged.add(id);
            cache.rows.set(id, row);
            const expanded = recentReviewPresentations.get(tab)?.expanded;
            if (row.type === 'review' && expanded && row.authorId && expanded.has(row.authorId)) {
                const rows = expanded.get(row.authorId);
                if (!rows.some(item => item.postId === id))
                    rows.push(row);
            }
        }
        if (fading.length)
            await Promise.allSettled(fading.map(animation => animation.finished));
        if (activeFeedTab() !== tab)
            return;
        const activeList = document.getElementById('pp652feed');
        if (!activeList)
            return;
        pp652FeedRender();
        await scrollToFeedTop(tab, activeList);
        if (activeList.isConnected && activeFeedTab() === tab)
            pulseFeedReviews(activeList, pulse);
    }
    catch (error) {
        console.warn('Apply new reviews', tab, errorCode(error));
    }
    finally {
        applying.delete(tab);
        const active = activeFeedTab();
        if (active)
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
let retries = 0;
const blocked = new Map();
function syncNotice(errors) {
    let el = document.getElementById('pp674notice');
    if (!errors.size) {
        el?.remove();
        return;
    }
    if (!el) {
        el = document.createElement('div');
        el.id = 'pp674notice';
        el.setAttribute('role', 'status');
        el.style.cssText =
            'position:fixed;top:12px;left:12px;right:12px;max-width:520px;margin:auto;z-index:150;background:#8b4520;color:white;padding:12px;border-radius:12px';
        document.body.append(el);
    }
    el.textContent = 'Community sync pending (' + [...errors].join(', ') + '). ';
    const retry = document.createElement('button');
    retry.textContent = 'Retry';
    retry.onclick = () => {
        blocked.clear();
        retries = 0;
        pp652Schedule();
    };
    const close = document.createElement('button');
    close.textContent = 'Dismiss';
    close.onclick = () => el.remove();
    el.append(retry, close);
}
async function pp652Publish() {
    const uid = scope;
    if (!uid || !publicFeed || auth.currentUser?.uid !== uid || !navigator.onLine)
        return;
    if (feedBusy) {
        feedAgain = true;
        return;
    }
    feedBusy = true;
    const errors = new Set();
    try {
        const profile = pp64profile();
        const base = {
            authorId: uid,
            displayName: String(profile.name || session.defaultName).slice(0, 80),
            icon: Number(profile.icon) || 0,
            color: profile.color || '#8265bd',
            iconColor: profile.iconColor || '#ffffff',
            ringColor: profile.ringColor || profile.color || '#8265bd',
        };
        const sources = new Map([reviewsKey, eventsKey, deletedKey, deletedStatusKey].map(key => [key, session.storage?.read(key) ?? null]));
        const deleted = new Set(readPref(deletedKey, []));
        const deletedStatuses = new Set(readPref(deletedStatusKey, []));
        const rows = [
            ...readPref(reviewsKey, []).filter(x => x?.id && typeof x.name === 'string' && Array.isArray(x.weights) && Array.isArray(x.details) &&
                !deleted.has(x.id)).map(x => ({
                id: 'review:' + x.id, source: reviewsKey, type: 'review',
                name: x.name, time: x.saved, score: score(x), calculatedScore: calculatedScore(x), personalAdjustment: personalAdjustment(x), finalScore: score(x), note: x.note,
                ...(x.containsSpoilers === true ? { containsSpoilers: true } : {}),
                action: 'posted a review', gameId: gameKey(x), breakdown: pp667Breakdown(x),
            })),
            ...pp64events().map(x => ({
                id: pp645id(x), source: eventsKey, type: 'status',
                name: x.name, time: x.time, score: 0, note: x.note,
                action: pp64word(x), gameId: x.gameId,
            })),
            ...[...deleted].map(id => ({
                id: 'review:' + id, source: deletedKey, type: 'delete',
                name: '', time: 0, score: 0, note: '', action: '', gameId: '',
            })),
            ...[...deletedStatuses].map(id => ({
                id, source: deletedStatusKey, type: 'delete',
                name: '', time: 0, score: 0, note: '', action: '', gameId: '',
            })),
        ];
        const visibilityEnabled = await activityVisibilityAvailable(fs, db);
        const receipts = new Map(Object.entries(readPref(receiptKey, {})));
        const preference = (key) => fs.doc(db, 'apps', 'playprint', 'users', uid, 'preferences', key);
        const jobs = await Promise.all(rows.map(async ({ id, source, ...row }) => {
            const payload = {
                ...row, name: String(row.name).slice(0, 160), note: String(row.note || '').slice(0, 5000),
                action: String(row.action).slice(0, 80), gameId: String(row.gameId || '').slice(0, 300),
            };
            const serialized = JSON.stringify(payload);
            const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
            const signature = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
            return { id, source, payload: JSON.parse(serialized), signature };
        }));
        const confirmed = new Map();
        for (const { id, source, payload, signature } of jobs) {
            if (auth.currentUser?.uid !== uid)
                break;
            if (receipts.get(id) === signature)
                continue;
            if (blocked.get(id) === signature) {
                errors.add('permission-denied');
                continue;
            }
            if (!Number.isFinite(payload.time) || payload.time > Date.now() + 300000 ||
                typeof payload.score !== 'number' || payload.score < 0 || payload.score > 102) {
                errors.add('invalid post data');
                continue;
            }
            const postId = encodeURIComponent(uid + ':' + id);
            const ref = fs.doc(publicFeed, postId);
            const statusDelete = source === deletedStatusKey;
            const section = source === eventsKey || statusDelete ? 'activity' : 'reviews';
            const settings = activitySectionRef(fs, db, uid, section);
            try {
                const saved = await fs.runTransaction(db, transaction => applyActivityChange(transaction, {
                    post: ref, source: preference(source), expectedSource: sources.get(source) ?? null,
                    ...(visibilityEnabled ? { visibility: {
                            settings, archive: fs.doc(settings, 'posts', postId),
                            marker: fs.doc(db, 'apps', 'playprint', 'activityVisibility', postId),
                        } } : {}),
                    ...(source === reviewsKey ? { tombstones: preference(deletedKey), reviewId: id.slice('review:'.length) } : {}),
                    ...(section === 'activity' ? { tombstones: preference(deletedStatusKey), statusId: id } : {}),
                    ...(statusDelete ? { deleteStatusCopies: true, statusEventsSource: preference(eventsKey),
                        statusEventsTimestamp: fs.serverTimestamp(), statusEventId: (event) => pp645id({ ...event, gameId: event.gameId || (event.name ? gameKey({ name: event.name }) : '') }) } : {}),
                    ...(source === deletedKey || statusDelete ? {} : { payload: { ...base, ...payload } }),
                }));
                if (!saved)
                    continue; // Private sync will schedule publishing when the source is confirmed.
                confirmed.set(id, { source, signature });
                if (source === deletedKey || statusDelete)
                    removeCachedPost(postId);
            }
            catch (error) {
                const code = errorCode(error) || 'unknown';
                if (code === 'permission-denied')
                    blocked.set(id, signature);
                errors.add(code);
                console.warn('Community activity sync', payload.type, code);
            }
        }
        if (auth.currentUser?.uid === uid && confirmed.size) {
            invalidateGameReviews();
            for (const [activityId, item] of confirmed) {
                if (item.source !== reviewsKey)
                    continue;
                const review = reviewLibrary.library.find(row => row.id === activityId.slice('review:'.length));
                if (!review)
                    continue;
                const personalScore = score(review);
                if (personalScore === null)
                    continue;
                const identity = gameKey(review);
                const game = gameFor(review.gameId || review.name) || { id: identity, name: review.name };
                void import('./game-reviews.js').then(async ({ reviewsForGame }) => {
                    if (auth.currentUser?.uid !== uid)
                        return;
                    const { posts } = await reviewsForGame(game);
                    if (auth.currentUser?.uid !== uid || scope !== uid)
                        return;
                    const communitySignal = communityReviewAchievementSignal(uid, review.id, identity, personalScore, posts, review.saved);
                    if (communitySignal)
                        void recordAchievementActivity(communitySignal);
                    const friends = new Set([...socialState.following].filter(friend => friend !== uid && socialState.followers.has(friend)));
                    const aliases = new Set(reviewGameIds(game, catalog, canonical));
                    const permittedFriendPosts = await pp652PermittedFriendReviewsForGame(game, [...aliases]);
                    for (const post of [...posts, ...permittedFriendPosts]) {
                        if (!post.authorId || !friends.has(post.authorId) || !aliases.has(post.gameId) || !Number.isFinite(post.score))
                            continue;
                        const comparison = friendReviewComparisonSignal(uid, post.authorId, identity, review.id, personalScore, post.score, true, Math.max(review.saved, post.time));
                        if (comparison)
                            void recordAchievementActivity(comparison);
                    }
                }).catch(error => console.warn('Review achievement evaluation', errorCode(error) || 'unavailable'));
            }
            if (navigation.page === 'gameprofile')
                void pp654Community();
            const latest = new Map(Object.entries(readPref(receiptKey, {})));
            for (const [id, { source, signature }] of confirmed) {
                if (session.storage?.read(source) === sources.get(source))
                    latest.set(id, signature);
            }
            writePref(receiptKey, Object.fromEntries(latest));
        }
    }
    catch (error) {
        errors.add(errorCode(error) || 'unknown');
    }
    finally {
        syncNotice(errors);
        if (!errors.size)
            retries = 0;
        if (retries < 3 && [...errors].some(code => ['unavailable', 'deadline-exceeded', 'aborted'].includes(code))) {
            setTimeout(pp652Schedule, 5000 * ++retries);
        }
        feedBusy = false;
        if (feedAgain) {
            feedAgain = false;
            pp652Schedule();
        }
    }
}
export function refreshPublishedActivity() {
    caches.clear();
    arrivals.clear();
    recentActivity = [];
    accepted.clear();
    recentReviewPresentations.clear();
    feedRows = [];
    discoveryRefresh = 0;
    invalidateGameReviews();
    refreshPublicExplore();
    if (navigation.page === 'browse' && profileConnection.activeTab === 'Games')
        void pp651SearchRun();
    if (navigation.page === 'gameprofile')
        void pp654Community();
    if (navigation.page === 'publicprofile')
        refreshVisibleProfile();
    if (navigation.page === 'feedreview')
        void verifyExpandedReview();
    pp652FeedRender();
    pp652Schedule();
}
async function verifyExpandedReview() {
    const selected = activityView.pp656Selected;
    if (!selected?.postId || selected.local)
        return;
    let visible = false;
    try {
        visible = (await fs.getDocFromServer(fs.doc(publicFeed, selected.postId))).exists();
        if (!visible && scope && selected.authorId) {
            const settings = activitySectionRef(fs, db, selected.authorId, selected.type === 'review' ? 'reviews' : 'activity');
            visible = (await fs.getDocFromServer(fs.doc(settings, 'posts', selected.postId))).exists();
        }
    }
    catch { /* Treat an unconfirmed read as unavailable. */ }
    if (!visible && navigation.page === 'feedreview' && activityView.pp656Selected === selected) {
        activityView.pp656Selected = null;
        navigation.page = 'home';
        render();
    }
}
function removeCachedPost(id) {
    feedRows = feedRows.filter(row => row.postId !== id);
    arrivals.delete(id);
    recentActivity = recentActivity.filter(row => row.postId !== id);
    for (const cache of caches.values())
        cache.rows.delete(id);
    pp652FeedRender();
}
let discoveryRefresh = 0;
function watchDiscoveryActivity() {
    if (!publicFeed || document.hidden || Date.now() < discoveryRefresh)
        return;
    discoveryRefresh = Date.now() + 120000;
    void fs.getDocs(fs.query(publicFeed, fs.orderBy('time', 'desc'), fs.limit(100))).then(snap => {
        feedRows = snap.docs.map(activityPost);
        if (activeFeedTab() === 'Friends' && caches.get('Friends')?.error)
            pp652FeedRender();
        if (profileConnection.activeTab === 'Games' &&
            document.querySelector('#pp651query')?.value === '' &&
            document.querySelector('#pp651results'))
            pp651SearchRun();
    }).catch(error => console.warn('Discovery activity unavailable', errorCode(error)));
}
const sharedQueries = new Map();
function rememberSharedGame(data) {
    const name = data.name ?? data.title;
    const id = data.id ?? (typeof data.title === 'string' ? 'custom:' + canonical(data.title) : undefined);
    if (typeof name !== 'string' || typeof id !== 'string' || gameFor(id))
        return;
    pp660Register({ id, name, ...(data.meta && typeof data.meta === 'object' ? { meta: data.meta } : {}) });
}
export function searchSharedGames(query) {
    const key = canonical(query);
    if (!sharedGames || !navigator.onLine || key.length < 2)
        return Promise.resolve();
    const existing = sharedQueries.get(key);
    if (existing && existing.expires > Date.now())
        return existing.request;
    const read = (field, prefix) => fs.getDocsFromServer(fs.query(sharedGames, fs.orderBy(field), fs.startAt(prefix), fs.endAt(prefix + '\uf8ff'), fs.limit(30)));
    const request = read('searchName', key)
        .then(async (snapshot) => {
        snapshot.docs.forEach(doc => rememberSharedGame(doc.data()));
        if (snapshot.empty) {
            const legacy = await read('title', query.trim());
            legacy.docs.forEach(doc => rememberSharedGame(doc.data()));
        }
    })
        .catch(error => {
        sharedQueries.delete(key);
        console.warn('Shared game search', errorCode(error));
    });
    sharedQueries.set(key, { expires: Date.now() + 300000, request });
    if (sharedQueries.size > 100)
        sharedQueries.delete(sharedQueries.keys().next().value);
    return request;
}
export function pp652Init() {
    pp677PickerInit();
    sharedGames = fs.collection(db, 'apps', 'playprint', 'games');
    publicFeed = fs.collection(db, 'apps', 'playprint', 'activity');
    void activityVisibilityAvailable(fs, db).then(available => {
        if (!available)
            return;
        let last;
        fs.onSnapshot(activityVisibilitySignal(fs, db), snapshot => {
            const timestamp = snapshot.data()?.changedAt;
            const current = timestamp ? timestamp.seconds + ':' + timestamp.nanoseconds : '';
            if (last !== undefined && current !== last)
                refreshPublishedActivity();
            last = current;
        }, error => console.warn('Activity visibility updates', errorCode(error)));
    }).catch(error => console.warn('Activity visibility availability', errorCode(error)));
    if (navigation.page === 'gameprofile')
        void pp654Community();
    let reactionFrame = 0;
    new MutationObserver(() => {
        if (!reactionFrame)
            reactionFrame = requestAnimationFrame(() => {
                reactionFrame = 0;
                pp672Watch();
            });
    }).observe(document.body, { childList: true, subtree: true });
    pp672Watch();
    window.addEventListener('online', () => {
        pp652Schedule();
        const tab = activeFeedTab();
        if (!tab)
            return;
        const cache = cacheFor(tab);
        if (cache.error)
            void loadFeedPage(tab, cache);
    });
    watchNewReviews();
    pp652FeedRender();
    if (scope)
        pp652Schedule();
}
export function registerSharedCatalog() {
    community.addGame = pp652Add;
    community.searchSharedGames = searchSharedGames;
}
function revealRecentReviews(button) {
    const list = button.closest('#pp652feed');
    const tab = activeFeedTab();
    if (!list || !tab || tab === 'Popular' || applying.has(tab))
        return;
    const presentation = recentReviewPresentations.get(tab);
    const author = button.dataset.moreReviews;
    const reviews = presentation?.available.get(author);
    if (!presentation || !reviews)
        return;
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const recent = reviews.filter(review => review.time >= cutoff && isUnseenReview(review, 'public:' + review.authorId + ':' + review.postId, tab));
    const scroll = window.scrollY;
    const restoreFocus = document.activeElement === button;
    const startHeight = button.getBoundingClientRect().height;
    if (recent.length)
        presentation.expanded.set(author, [...recent]);
    pp652FeedRender();
    const group = [...list.querySelectorAll('[data-revealed-reviews]')]
        .find(element => element.dataset.revealedReviews === author);
    if (restoreFocus)
        group?.previousElementSibling?.querySelector('.pp656author')
            ?.focus({ preventScroll: true });
    if (group && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const height = group.getBoundingClientRect().height;
        group.animate([
            { height: Math.min(startHeight, height) + 'px', overflow: 'clip', opacity: 0 },
            { height: height + 'px', overflow: 'clip', opacity: 1 },
        ], { duration: 250, easing: 'ease-out' });
    }
    window.scrollTo({ top: scroll, behavior: 'instant' });
}
export function attachFeedSyncAndDelete() {
    community.requireAccount = () => gate('Sign in to continue');
    document.addEventListener('toggle', event => {
        const panel = event.target;
        if (!panel.matches('details[data-explore-community]'))
            return;
        const list = panel.querySelector('[data-explore-review-list]');
        if (!list)
            return;
        if (panel.open) {
            list.id = 'pp652feed';
            pp652FeedRender();
        }
        else {
            list.removeAttribute('id');
        }
    }, true);
    document.addEventListener('click', event => {
        const target = event.target;
        const communityTab = target.closest('[data-community-view]');
        if (communityTab) {
            const list = document.getElementById('pp652feed');
            const tab = communityTab.dataset.communityView;
            if (list?.hasAttribute('data-explore-review-list') && (tab === 'Global' || tab === 'Popular')) {
                list.dataset.feedKind = tab;
                communityTab.parentElement?.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button === communityTab)));
                pp652FeedRender();
            }
            return;
        }
        const quickSort = target.closest('[data-popular-quick]')?.dataset.popularQuick;
        if (quickSort === 'score' || quickSort === 'reactions') {
            popularSort = quickSort;
            pp652FeedRender();
            document.querySelector(`[data-popular-quick="${quickSort}"]`)?.focus({ preventScroll: true });
            return;
        }
        if (target.closest('[data-popular-sort]'))
            openPopularSort();
        const moreReviews = target.closest('[data-more-reviews]');
        if (moreReviews)
            revealRecentReviews(moreReviews);
        if (target.closest('[data-feed-new]'))
            void applyNewReviews();
        if (target.closest('[data-feed-page]')) {
            const tab = activeFeedTab();
            if (tab)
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
                writePref(deletedKey, [
                    ...new Set([...readPref(deletedKey, []), id]),
                ]);
                reviewLibrary.library = reviewLibrary.library.filter((x) => x.id !== id);
                persist();
            }
            removeCachedPost(post.postId);
            pp652Schedule();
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

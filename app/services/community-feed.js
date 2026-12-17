import { designConfirm, designNotice } from '../ui/design-dialog.js';
import { checkPostedHoursPublication } from './posted-hours-capability.js';
import { publishedHoursField, statusOffersPlayedHours } from '../domain/playtime.js';
import { checkPlayPlatformPublication, publishedPlayPlatform } from './play-platform-capability.js';
import { activitySectionRef, activityVisibilityAvailable, activityVisibilitySignal, readActivityAudience } from './activity-visibility.js';
import { invalidateGameReviews } from './game-reviews.js';
import { pp654Community } from '../ui/game-community.js';
import { applyActivityChange, isDeletionAwareStatusPost, removePublishedStatus, deletedKey, deletedStatusKey, eventsKey, receiptKey, reviewsKey, savedActivityStatusId, statusTextProjection } from './activity-sync.js';
import { filterUnseenAdditionalReviews, latestOwnReview, newest } from '../domain/feed-order.js';
import { activityPost, homeFeedPageSize, isGlobalHomeReview, popularActivitySampleSize, ReviewPager, trimHomeFeedRows } from './review-feeds.js';
import { canAutoPageHomeFeed, isSharedHomeStatus } from '../domain/home-activity.js';
import { beginHomeVisit, readHomeVisit } from './home-visit.js';
import { homeActivityCutoff } from '../domain/home-activity-window.js';
import { HomeReviewStacks, homeStackKey } from '../domain/home-review-stacks.js';
import { attachHomeBottomReveal, homeBottomRevealMarkup } from '../ui/home-bottom-reveal.js';
import { animateHomeReviewAppended, animateHomeStackClose, animateHomeStackOpen, homeReviewAppendedMarkup, homeReviewStackMarkup } from '../ui/home-review-stacks.js';
import { checkStatusFeedSharing, hasStatusFeedSharing } from './status-feed-capability.js';
import { clearViewedFeedHighlights, isUnseenReview, pulseFeedReviews, unseenForPulse } from '../ui/feed-highlights.js';
import { errorCode } from './firebase-types.js';
import { calculatedScore, personalAdjustment, score } from '../domain/scoring.js';
import { auth, gate, scope } from './auth.js';
import { catalogCanonicalId, canonical, catalog, gameFor, gameKey, pp660Register } from './catalog.js';
import { pp660Search, pp661Rows } from '../ui/game-search.js';
import { readPref, writePref } from './preferences.js';
import { db, fs, pp651Refresh, isInitialFollowGraphSettled, initialFollowGraphFailed, pp651SearchRun, profileConnection, publicDisplayName, socialState, } from './profiles.js';
import { pp672Watch, pp677PickerInit } from './reactions.js';
import { community, session } from './runtime.js';
import { navigation } from '../state/navigation.js';
import { persist, reviewLibrary } from '../state/review-library.js';
import { activityView, pp655Tab, syncHomeFeedDefault } from '../ui/activity.js';
import { finishHomeFeedConnection, homeFeedPending, homePagePending, replaceLoadingContent } from '../ui/cartridge-loading.js';
import { communityReviewAchievementSignal, friendReviewComparisonSignal } from '../domain/social-achievements.js';
import { recordAchievementActivity } from './achievement-store.js';
import { reviewGameIds } from '../domain/game-reviews.js';
import { categoryOrder, popularSorts, qualifiesForPopularUpdate, reactionOrder } from '../domain/popular-sort.js';
import { rankableReactions } from './review-popularity.js';
import { pp633Icon } from '../ui/icons.js';
import { esc, v61dialog } from '../ui/dom.js';
import { pp656Card, pp667Breakdown } from '../ui/feed.js';
import { paintFriendsArePlaying } from '../ui/friends-are-playing.js';
import { invalidateExploreDiscovery, paintExploreDiscovery, prepareExploreDiscovery, setExploreVisibilityLive } from '../ui/explore-discovery.js';
import { refreshExploreReviews } from '../ui/explore-reviews.js';
import { pp645id } from '../ui/journal.js';
import { refreshPublicExplore } from '../ui/explore.js';
import { refreshVisibleProfile } from '../ui/public-profile.js';
import { pp64events, pp64profile, pp64word } from '../ui/profile.js';
import { render } from '../ui/shell.js';
let sharedGames;
export let publicFeed;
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
export function pp652GameSearch(el) {
    const input = document.querySelector('#pp651query'), q = input?.value.trim() || '';
    if (!q)
        return;
    pp660Search(input, el, (rows) => {
        el.innerHTML = pp661Rows(rows, 'data-652gameview', true);
        el.dataset.ppSearchRendered = 'Games:' + q;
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
let initialFeedFallback = null;
let initialFeedFallbackAt = 0;
let initialSharingCheck = false;
let visit;
let visitPending = false;
let visitLoading = false;
function cutoffForHome(now = Date.now()) {
    return homeActivityCutoff(now, visit?.previous ?? null);
}
function resolveHomeVisit() {
    const uid = scope;
    if (!uid || visit || visitLoading || !navigator.onLine)
        return;
    const sameUser = () => scope === uid && auth.currentUser?.uid === uid;
    visitLoading = true;
    visitPending = true;
    const wait = setTimeout(() => { visitPending = false; pp652FeedRender(); }, 1500);
    void beginHomeVisit(fs, db, uid, sessionStorage, sameUser).then(result => {
        if (!result || !sameUser())
            return;
        const oldCutoff = cutoffForHome();
        visit = result;
        if (cutoffForHome() < oldCutoff)
            caches.delete('Friends');
    }).catch(error => {
        console.warn('Home visit could not be saved', errorCode(error) || 'unavailable');
    }).finally(() => {
        clearTimeout(wait);
        visitLoading = visitPending = false;
        if (sameUser())
            pp652FeedRender();
    });
}
let initialFeedRetriedAt = -Infinity;
const initialFeedWaiters = new Set();
function waitingForInitialFriends(tab) {
    if (!scope || tab === 'Popular')
        return false;
    const waitingForGraph = !isInitialFollowGraphSettled() && !initialFollowGraphFailed();
    return waitingForGraph || (tab === 'Friends' && (visitPending ||
        (initialFeedWaiters.size > 0 && initialSharingCheck)));
}
export function waitForInitialHomeFeed(signal) {
    return new Promise(resolve => {
        if (signal.aborted) {
            resolve();
            return;
        }
        const finish = () => {
            initialFeedWaiters.delete(finish);
            signal.removeEventListener('abort', finish);
            resolve();
        };
        initialFeedWaiters.add(finish);
        signal.addEventListener('abort', finish, { once: true });
        if (publicFeed)
            pp652FeedRender();
    });
}
const feedUnavailable = '<p class="muted" role="alert">Couldn’t connect to the community.</p><button type="button" data-feed-page>Try again</button>';
export function settleInitialHomeFeedFailure() {
    initialFeedRetriedAt = -Infinity;
    initialFeedFallback = pp655Tab;
    initialFeedFallbackAt = Date.now() + 9_000;
    pp652FeedRender();
    // A slow follow graph may outlast startup without being an offline failure.
    window.setTimeout(() => { if (initialFeedFallback !== null)
        pp652FeedRender(); }, 9_000);
}
const arrivals = new Map();
let recentActivity = [];
const accepted = new Map();
const feedGraphKeys = new Map();
let contentObserver;
// Scroll demand belongs to the feed cursor, not to a disposable Home mount.
const homeAutoPageAt = new WeakMap();
const applying = new Set();
let homePullTab;
const recentReviewPresentations = new Map();
let homeReviewSession;
let homeReviewMount;
let homeRevealBinding;
const closingHomeStacks = new WeakSet();
function homeReviewModel(element) {
    if (!homeReviewSession || homeReviewSession.viewer !== scope)
        homeReviewSession = { viewer: scope, model: new HomeReviewStacks() };
    // A route remount reuses the viewer’s in-memory deck state. layout() still
    // discards selections and expanded cards no longer present in authorized rows.
    homeReviewMount = element;
    return homeReviewSession.model;
}
function homeBottomReady(element, model) {
    const cache = caches.get('Friends');
    return navigation.page === 'home' && pp655Tab === 'Friends' && element.isConnected &&
        homeReviewMount === element && homeReviewSession?.viewer === scope && homeReviewSession.model === model &&
        !!cache?.loaded && !cache.more && !cache.loading && !cache.error && !mixedRefresh &&
        homePullTab !== 'Friends' && !applying.has('Friends') && !!element.querySelector('[data-home-bottom-reveal]');
}
function holdHomePosition(element, anchor, action) {
    const id = anchor?.dataset.homePost;
    const top = anchor?.getBoundingClientRect().top;
    const previous = window.scrollY;
    action();
    const after = id ? [...element.querySelectorAll('[data-home-post]')].find(card => card.dataset.homePost === id) : undefined;
    if (after && top !== undefined)
        window.scrollTo({ top: window.scrollY + after.getBoundingClientRect().top - top, behavior: 'instant' });
    else
        window.scrollTo({ top: previous, behavior: 'instant' });
}
function revealHomeBottom(element, model) {
    if (!homeBottomReady(element, model))
        return;
    const trigger = element.querySelector('[data-home-bottom-reveal]');
    const focused = trigger === document.activeElement;
    const anchor = [...element.querySelectorAll('[data-home-post]')].at(-1);
    const added = model.reveal();
    if (!added)
        return;
    holdHomePosition(element, anchor, pp652FeedRender);
    animateHomeReviewAppended(element, added);
    if (focused) {
        const cards = [...element.querySelectorAll('[data-home-review-appended] [data-home-post]')];
        const first = cards.at(-added);
        first?.querySelector('[data-656game]')?.focus({ preventScroll: true });
    }
}
function bindHomeBottom(element) {
    if (homeRevealBinding?.element === element)
        return;
    homeRevealBinding?.cleanup();
    const cleanup = attachHomeBottomReveal({
        root: element,
        isReady: () => !!homeReviewSession && homeBottomReady(element, homeReviewSession.model),
        reveal: () => { if (homeReviewSession)
            revealHomeBottom(element, homeReviewSession.model); },
    });
    homeRevealBinding = { element, cleanup };
}
const shuffleMounts = new WeakMap();
const coverMounts = new WeakSet();
let shuffle;
let coverFlow;
let pendingCover;
function prepareHomeCover() {
    pendingCover ??= Promise.all([import('../ui/card-shuffle.js'), import('../ui/cover-flow.js')]).then(([deck, cover]) => {
        shuffle = deck;
        coverFlow = cover;
        if (navigation.page === 'home' && pp655Tab === 'Friends')
            pp652FeedRender();
    }).catch(() => { pendingCover = undefined; });
}
function beforeHomeContinuation(element, stage, signal) {
    const author = stage.closest('[data-home-review-stack]')?.dataset.homeReviewStack;
    const front = stage.dataset.cardShuffle;
    if (!author || author.startsWith('status:') || !front || !scope || pp655Tab !== 'Friends' ||
        homeReviewMount !== element || homeReviewSession?.viewer !== scope)
        return;
    const deck = homeReviewSession.model.continuationIds(author, front);
    if (!deck)
        return;
    return import('../ui/review-continuation.js').then(({ revealReviewContinuation }) => revealReviewContinuation(stage, author, deck, signal)).catch(() => false);
}
function bindHomeShuffle(element) {
    if (!shuffle)
        return;
    let change = shuffleMounts.get(element);
    if (!change) {
        change = (stage, step, index) => {
            const wrapper = stage.closest('[data-home-review-stack]');
            const author = wrapper?.dataset.homeReviewStack;
            const front = stage.dataset.cardShuffle;
            const session = homeReviewSession;
            if (!author || !front || navigation.page !== 'home' || pp655Tab !== 'Friends' ||
                homeReviewMount !== element || !session || session.viewer !== scope)
                return;
            const focused = wrapper?.contains(document.activeElement) && document.activeElement?.matches('[data-card-shuffle-advance], [data-cover-dot]');
            if (!(index === undefined ? session.model.rotate(author, front, step) : session.model.select(author, front, index)))
                return;
            pp652FeedRender();
            if (focused)
                [...element.querySelectorAll('[data-home-review-stack]')]
                    .find(node => node.dataset.homeReviewStack === author)
                    ?.querySelector('[data-cover-dot][aria-current=true], [data-card-shuffle-advance]')?.focus({ preventScroll: true });
        };
        shuffleMounts.set(element, change);
        shuffle.bindCardShuffle(element, change, (stage, signal) => beforeHomeContinuation(element, stage, signal));
    }
    if (coverFlow && !coverMounts.has(element)) {
        coverMounts.add(element);
        const select = change;
        coverFlow.bindCoverFlow(element, (stage, index) => select(stage, 1, index), stage => beforeHomeContinuation(element, stage));
    }
}
function selectHomeStack(button, close) {
    const element = button.closest('#pp652feed');
    const wrapper = button.closest('[data-home-review-stack]');
    const author = close ? button.dataset.homeReviewStackClose : button.dataset.homeReviewStackOpen;
    if (!element || !wrapper || !author || navigation.page !== 'home' || pp655Tab !== 'Friends' || homeReviewMount !== element ||
        !homeReviewSession || homeReviewSession.viewer !== scope)
        return;
    const model = homeReviewSession.model;
    const focused = document.activeElement === button;
    const currentWrapper = () => [...element.querySelectorAll('[data-home-review-stack]')]
        .find(stack => stack.dataset.homeReviewStack === author);
    const anchor = wrapper.querySelector('[data-home-post]') || undefined;
    if (!close) {
        if (!model.open(author))
            return;
        holdHomePosition(element, anchor, pp652FeedRender);
        const next = currentWrapper();
        if (next)
            animateHomeStackOpen(next);
        if (focused)
            next?.querySelector('[data-home-review-stack-close]')?.focus({ preventScroll: true });
        return;
    }
    if (closingHomeStacks.has(wrapper))
        return;
    closingHomeStacks.add(wrapper);
    button.disabled = true;
    void animateHomeStackClose(wrapper).finally(() => {
        if (element !== homeReviewMount || !element.isConnected || homeReviewSession?.model !== model)
            return;
        if (!model.close(author))
            return;
        holdHomePosition(element, anchor, pp652FeedRender);
        if (focused) {
            const next = currentWrapper();
            (next?.querySelector('[data-home-review-stack-open], .pp656author') ??
                [...element.querySelectorAll('[data-home-post]')].find(card => card.dataset.homePost === anchor?.dataset.homePost)
                    ?.querySelector('.pp656author'))?.focus({ preventScroll: true });
        }
    });
}
function cacheFor(tab) {
    if (tab !== 'Popular') {
        const key = JSON.stringify([scope, [...socialState.following].sort(),
            ...(tab === 'Friends' ? [hasStatusFeedSharing(), [...socialState.followers].sort()] : [])]);
        if (key !== feedGraphKeys.get(tab)) {
            feedGraphKeys.set(tab, key);
            caches.delete(tab);
            recentReviewPresentations.delete(tab);
        }
    }
    if (!caches.has(tab)) {
        caches.set(tab, makeFeedCache(tab));
    }
    return caches.get(tab);
}
function makeFeedCache(tab) {
    return { pager: new ReviewPager(tab, fs, publicFeed, scope, socialState.following, socialState.followers, tab === 'Friends' && hasStatusFeedSharing(), tab === 'Friends' ? cutoffForHome() : undefined, true, Date.now() - 7 * 86_400_000), rows: new Map(), loading: false, loaded: false, more: true, error: false, refreshedAt: null };
}
let mixedRefresh;
let lastMixedRefresh = 0;
const mixedMounts = new WeakSet();
const homeFreshMs = 60_000;
async function refreshMixedHome() {
    if (!hasStatusFeedSharing() || !publicFeed || navigation.page !== 'home' || pp655Tab !== 'Friends' ||
        document.hidden || Date.now() < lastMixedRefresh)
        return;
    const current = cacheFor('Friends');
    if (!current.loaded ||
        (current.refreshedAt !== null && Date.now() - current.refreshedAt < homeFreshMs) ||
        current.loading || mixedRefresh || homePullTab === 'Friends' || applying.has('Friends'))
        return;
    lastMixedRefresh = Date.now() + 15_000;
    const viewer = scope;
    const next = makeFeedCache('Friends');
    mixedRefresh = current;
    pp652FeedRender();
    let timeout;
    try {
        if (!navigator.onLine)
            throw Error('Offline');
        next.more = await Promise.race([
            next.pager.page(next.rows, () => true),
            new Promise((_, reject) => { timeout = setTimeout(() => reject(Error('Refresh timed out')), 10_000); }),
        ]);
        if (viewer !== scope || current !== cacheFor('Friends'))
            return;
        next.loaded = true;
        next.refreshedAt = Date.now();
        const shown = accepted.get('Friends') ?? new Set();
        for (const id of next.rows.keys())
            if (arrivals.has(id))
                shown.add(id);
        accepted.set('Friends', shown);
        caches.set('Friends', next);
    }
    catch (error) {
        // Retain reviews but do not show potentially revoked status posts from a stale snapshot.
        for (const [id, post] of current.rows)
            if (post.type === 'status')
                current.rows.delete(id);
        // A failed refresh must not let the old cursor reintroduce buffered statuses.
        current.pager = makeFeedCache('Friends').pager;
        current.more = true;
        console.warn('Friend feed refresh', errorCode(error) || 'unavailable');
    }
    finally {
        if (timeout !== undefined)
            clearTimeout(timeout);
        mixedRefresh = undefined;
        if (navigation.page === 'home' && pp655Tab === 'Friends')
            pp652FeedRender();
    }
}
/** Replace only the active feed after a server read succeeds. Keep the old list on failure. */
export async function refreshHomeFeed() {
    if (homePullTab || !publicFeed || !navigator.onLine || navigation.page !== 'home' ||
        !document.getElementById('pp652feed'))
        return false;
    const tab = pp655Tab;
    const current = cacheFor(tab);
    if (current.loading || current === mixedRefresh || applying.has(tab) || waitingForInitialFriends(tab))
        return false;
    const viewer = scope;
    const next = makeFeedCache(tab);
    let timeout;
    homePullTab = tab;
    paintReviewButton(tab, current);
    try {
        next.more = await Promise.race([
            next.pager.page(next.rows, () => true),
            new Promise((_, reject) => {
                timeout = setTimeout(() => reject(new Error('Feed refresh timed out')), 10_000);
            }),
        ]);
        if (viewer !== scope || navigation.page !== 'home' || tab !== pp655Tab ||
            !document.getElementById('pp652feed') || current !== cacheFor(tab))
            return false;
        next.loaded = true;
        next.refreshedAt = Date.now();
        const shown = accepted.get(tab) ?? new Set();
        for (const id of next.rows.keys())
            if (arrivals.has(id))
                shown.add(id);
        accepted.set(tab, shown);
        // Do not keep expanded review copies from the superseded snapshot.
        recentReviewPresentations.delete(tab);
        caches.set(tab, next);
        pp652FeedRender();
        return true;
    }
    catch (error) {
        console.warn('Home feed refresh', errorCode(error) || 'unavailable');
        return false;
    }
    finally {
        if (timeout !== undefined)
            clearTimeout(timeout);
        homePullTab = undefined;
        // An independent audience or account signal may have replaced the cursor while
        // pull refresh held the tab. Let that fresh cursor load after the hold ends.
        if (navigation.page === 'home' && pp655Tab === tab)
            pp652FeedRender();
    }
}
/** Refresh the carousel only after the Home pull area has collapsed. */
export function refreshHomeFriendsCarousel() {
    if (!publicFeed || navigation.page !== 'home' || pp655Tab !== 'Friends')
        return;
    paintFriendsArePlaying(publicFeed, favoriteFeedAuthors(cacheFor('Friends')), true);
}
function favoriteFeedAuthors(cache) {
    return [...new Set([...cache.rows.values()].sort(newest).flatMap(post => post.authorId ? [post.authorId] : []))];
}
function newReviews(tab, cache) {
    const candidates = tab === 'Popular' ? recentActivity.filter(row => arrivals.has(row.postId)) : arrivals.values();
    const now = Date.now();
    return [...candidates].filter(row => {
        const id = row.postId;
        return !cache.rows.has(id) && !accepted.get(tab)?.has(id) &&
            (row.type === 'review' || (tab === 'Friends' && hasStatusFeedSharing() &&
                row.time >= cutoffForHome(now) && isSharedHomeStatus(row, now))) &&
            (tab !== 'Friends' || socialState.following.has(row.authorId)) &&
            (tab !== 'Global' || isGlobalHomeReview(row, scope, socialState.following)) &&
            (tab !== 'Popular' || qualifiesForPopularUpdate(row, popularSort, now));
    });
}
function paintReviewButton(tab, cache) {
    const button = document.querySelector('[data-feed-new]');
    if (!button || tab !== pp655Tab)
        return;
    const count = cache.loaded && !applying.has(tab) ? newReviews(tab, cache).length : 0;
    const busy = cache.loading || homePullTab === tab || cache === mixedRefresh;
    button.toggleAttribute('aria-busy', busy);
    button.disabled = busy;
    button.hidden = !count;
    if (count)
        button.textContent = tab === 'Friends' && hasStatusFeedSharing()
            ? (count === 1 ? '1 new post available' : count + ' new posts available')
            : (count === 1 ? '1 new review available' : count + ' new reviews available');
}
/** Keep the request state in the feed, never inside the navigation dock. */
function paintFeedPageLoading() {
    const slot = document.querySelector('#app [data-home-page-loading]');
    if (!slot)
        return;
    const tab = pp655Tab;
    const cache = caches.get(tab);
    if (navigation.page === 'home' && cache?.loaded && cache.loading) {
        if (slot.dataset.loadingTab !== tab) {
            slot.innerHTML = homePagePending;
            slot.dataset.loadingTab = tab;
        }
        slot.hidden = false;
    }
    else if (slot.dataset.loadingTab) {
        const succeeded = slot.dataset.loadingTab === tab && cache?.loaded && !cache.error;
        delete slot.dataset.loadingTab;
        if (succeeded)
            finishHomeFeedConnection(slot, true);
        else {
            slot.hidden = true;
            slot.replaceChildren();
        }
    }
}
function requestHomePage(sentinel, explicit = false) {
    if (!sentinel.isConnected || navigation.page !== 'home' || document.hidden)
        return;
    const tab = pp655Tab;
    if (tab !== 'Friends' && tab !== 'Global')
        return;
    const current = cacheFor(tab);
    if (!current.loaded || current.error || current.loading || !current.more || applying.has(tab) ||
        !publicFeed || homePullTab === tab || current === mixedRefresh || waitingForInitialFriends(tab))
        return;
    const scroll = Math.max(0, window.scrollY);
    const last = homeAutoPageAt.get(current);
    if (!canAutoPageHomeFeed(last?.scroll, scroll) && (!explicit || Date.now() - (last?.time ?? 0) < 750))
        return;
    homeAutoPageAt.set(current, { scroll, time: Date.now() });
    void loadFeedPage(tab, current);
}
let homeDemandFrame = 0;
function observeHomeDemand(explicit = false) {
    if (homeDemandFrame || navigation.page !== 'home')
        return;
    homeDemandFrame = requestAnimationFrame(() => {
        homeDemandFrame = 0;
        const sentinel = document.querySelector('[data-home-feed-sentinel]');
        if (!sentinel)
            return;
        const bounds = sentinel.getBoundingClientRect();
        if (bounds.bottom >= 0 && bounds.top <= window.innerHeight + 180)
            requestHomePage(sentinel, explicit);
    });
}
// A completed background page must not replace the pointer-captured deck.
function paintSettledFeed(tab, cache) {
    if (navigation.page !== 'home' || pp655Tab !== tab || caches.get(tab) !== cache)
        return;
    const list = document.querySelector('#pp652feed');
    const paint = () => {
        if (!list || !cache.loaded || window.scrollY <= 0) {
            pp652FeedRender();
            return;
        }
        const anchor = [...list.querySelectorAll('[data-home-post]')].find(card => {
            const rect = card.getBoundingClientRect();
            return !card.closest('[inert]') && rect.bottom > 0 && rect.top < window.innerHeight;
        });
        holdHomePosition(list, anchor, pp652FeedRender);
    };
    const selectors = '[data-card-shuffle-active],[data-cover-expanded],[data-cover-navigating],[data-review-continuation][data-dragging],[data-review-continuation]:has([aria-busy="true"])';
    if (!list?.querySelector(selectors)) {
        paint();
        return;
    }
    const root = document.querySelector('#app');
    if (!root)
        return;
    const observer = new MutationObserver(() => {
        if (list.isConnected && list.querySelector(selectors))
            return;
        observer.disconnect();
        if (list.isConnected && navigation.page === 'home' && pp655Tab === tab && caches.get(tab) === cache)
            paint();
    });
    observer.observe(root, { subtree: true, childList: true, attributes: true,
        attributeFilter: ['data-card-shuffle-active', 'data-cover-expanded', 'data-cover-navigating', 'data-dragging', 'aria-busy'] });
}
async function loadFeedPage(tab, cache) {
    if (!publicFeed || homePullTab === tab || cache.loading || !cache.more || cache === mixedRefresh ||
        waitingForInitialFriends(tab))
        return;
    if (!navigator.onLine) {
        if (!cache.error) {
            cache.error = true;
            pp652FeedRender();
        }
        return;
    }
    const staged = new Map(cache.rows);
    cache.loading = true;
    cache.error = false;
    if (initialFeedFallback === tab)
        initialFeedFallback = null;
    const requestDeadline = window.setTimeout(() => {
        if (caches.get(tab) !== cache || !cache.loading)
            return;
        // The web SDK can't cancel a server read. Retire this cursor so a late
        // result cannot change the visible feed or race a manual retry.
        caches.set(tab, { ...cache, pager: makeFeedCache(tab).pager,
            rows: new Map(cache.rows), loading: false, error: true });
        if (navigation.page === 'home' && tab === pp655Tab)
            pp652FeedRender();
    }, 15_000);
    if (pp655Tab === tab) {
        pp652FeedRender();
        paintReviewButton(tab, cache);
        paintFeedPageLoading();
    }
    try {
        const initialCount = staged.size;
        for (let attempt = 0;; attempt++) {
            try {
                const more = await cache.pager.page(staged, row => !arrivals.has(row.postId) || !!accepted.get(tab)?.has(row.postId), homeFeedPageSize - (staged.size - initialCount));
                if (caches.get(tab) !== cache)
                    return;
                cache.rows = staged;
                cache.more = more;
                break;
            }
            catch (error) {
                if (attempt >= 2 || !['unavailable', 'deadline-exceeded', 'aborted', 'internal'].includes(errorCode(error) ?? ''))
                    throw error;
                await new Promise(resolve => setTimeout(resolve, 500 * (2 ** attempt)));
                if (tab !== pp655Tab || navigation.page !== 'home' || caches.get(tab) !== cache)
                    return;
                if (!navigator.onLine)
                    throw error;
            }
        }
        if (!cache.loaded)
            cache.refreshedAt = Date.now();
        cache.loaded = true;
    }
    catch (error) {
        console.warn('Review feed page', tab, errorCode(error));
        if (caches.get(tab) !== cache)
            return;
        // The failed draft may contain partially hydrated decks. Only a fresh
        // cursor may retry them, keeping previously displayed rows intact.
        cache.pager = makeFeedCache(tab).pager;
        cache.error = true;
    }
    finally {
        window.clearTimeout(requestDeadline);
        cache.loading = false;
        paintFeedPageLoading();
        paintSettledFeed(tab, cache);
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
    if (!el)
        return;
    syncHomeFeedDefault(scope, !scope || isInitialFollowGraphSettled(), socialState.following.size > 0);
    const tab = pp655Tab;
    if (!publicFeed) {
        if (initialFeedFallback === tab && el.dataset.feedMarkup !== feedUnavailable) {
            replaceLoadingContent(el, feedUnavailable);
            el.dataset.feedMarkup = feedUnavailable;
        }
        return;
    }
    const cache = cacheFor(tab);
    const mixed = tab === 'Friends' && hasStatusFeedSharing();
    if (mixed && !mixedMounts.has(el)) {
        mixedMounts.add(el);
        if (cache.loaded)
            void refreshMixedHome();
    }
    paintFriendsArePlaying(publicFeed, tab === 'Friends' ? favoriteFeedAuthors(cache) : []);
    const awaitingFriends = waitingForInitialFriends(tab);
    if (cache.loaded && !awaitingFriends && initialFeedFallback === tab)
        initialFeedFallback = null;
    const showError = cache.error || (initialFeedFallback === tab && !cache.loading && (!awaitingFriends || Date.now() >= initialFeedFallbackAt));
    el.dataset.feedTab = tab;
    const rows = [...cache.rows.values()];
    let cards;
    let bottom = '';
    if (tab === 'Friends') {
        const source = rows;
        // Only build and score the card we actually show.
        const review = cache.loaded || source.length ? latestOwnReview(reviewLibrary.library, scope) : undefined;
        const finalScore = review && score(review);
        const ownRecent = review ? [{
                ...review, type: 'review', time: review.saved, displayName: pp64profile().name,
                authorId: scope || undefined, postId: scope ? encodeURIComponent(scope + ':review:' + review.id) : review.id,
                local: true, gameId: gameKey(review), score: finalScore,
                calculatedScore: calculatedScore(review), personalAdjustment: personalAdjustment(review), finalScore,
            }] : [];
        const model = homeReviewModel(el);
        const layout = model.layout([
            ...source.filter(row => row.type !== 'status' || (mixed && cache !== mixedRefresh)), ...(scope ? ownRecent : []),
        ], scope, cutoffForHome(), cache.pager.reviewStackCutoff);
        const card = (post) => pp656Card(post, false, false, '', tab, mixed && post.type === 'status', true);
        if (!coverFlow && [...layout.stacks.values()].some(stack => stack.deck && stack.deck.length <= 5))
            prepareHomeCover();
        cards = layout.primary.map(row => {
            const key = homeStackKey(row);
            const stack = key ? layout.stacks.get(key) : undefined;
            // Wrapping a review never changes the existing card or its hit targets.
            return stack && row.authorId && (stack.available.length || stack.expanded.length)
                ? homeReviewStackMarkup(key, card(stack.front ?? row), stack.available.length, stack.expanded.map(card), stack.next && stack.previous && stack.front?.postId ? {
                    frontId: stack.front.postId, nextCard: card(stack.next), previousCard: card(stack.previous), index: stack.index ?? 0,
                    deckCards: coverFlow && stack.deck && stack.deck.length <= 5 ? stack.deck.map(card) : undefined,
                } : undefined, row.type === 'status' ? 'status' : 'review') : card(row);
        }).join('') + (scope ? '' : ownRecent.map(card).join('')) + homeReviewAppendedMarkup(layout.appended.map(card));
        const end = cache.loaded && !cache.more && !cache.loading && !showError &&
            !mixedRefresh && homePullTab !== 'Friends' && !awaitingFriends;
        const hasPosts = layout.primary.length + layout.appended.length + (scope ? 0 : ownRecent.length) > 0;
        bottom = homeBottomRevealMarkup(end && layout.hidden.length > 0, end && hasPosts && !layout.hidden.length);
        bindHomeBottom(el);
        bindHomeShuffle(el);
    }
    else if (tab === 'Global') {
        cards = rows.filter(row => isGlobalHomeReview(row, scope, socialState.following)).sort(newest)
            .map(row => pp656Card(row, false, false, '', tab, false, true)).join('');
    }
    else {
        const ordered = popularSort === 'reactions' ? rows.sort(reactionOrder) : categoryOrder(rows, popularSort);
        cards = ordered.map(row => pp656Card(row, false, false, '', tab)).join('');
    }
    const message = tab === 'Global' && cache.more ? 'No eligible reviews in this batch. Keep browsing.' : tab === 'Friends' ? (mixed ? 'Follow users to see their activity here.' : 'Follow users to see their reviews here.') :
        tab === 'Popular' && popularSort !== 'reactions' ? 'No recent reviews rated this category.' : 'No public reviews yet.';
    const activeSort = popularSorts.find(option => option.key === popularSort) ?? popularSorts[0];
    const sortButton = tab === 'Popular' ?
        '<button type="button" class="plain popular-sort-button" data-popular-sort aria-haspopup="dialog">' +
            pp633Icon(activeSort.icon) + '<span>Sort: ' + esc(activeSort.label) + '</span></button>' : '';
    const empty = cards || (!cache.loaded && !showError
        ? homeFeedPending
        : showError
            ? '<p class="muted" role="alert">Couldn’t connect to the community.</p>'
            : '<p class="muted">' + message + '</p>');
    const html = sortButton + empty +
        (showError ? '<button type="button" data-feed-page>Try again</button>' :
            cache.more && cache.loaded && (tab === 'Friends' || tab === 'Global')
                ? '<div data-home-feed-sentinel aria-hidden="true" style="height:1px"></div>' : bottom);
    if (el.dataset.feedMarkup !== html || el.dataset.renderedFeedTab !== tab) {
        el.dataset.renderedFeedTab = tab;
        if (cache.loaded && !showError)
            finishHomeFeedConnection(el);
        replaceLoadingContent(el, html);
        el.dataset.feedMarkup = html;
        contentObserver?.disconnect();
        const sentinel = el.querySelector('[data-home-feed-sentinel]');
        if (sentinel && !showError) {
            contentObserver ??= new IntersectionObserver(entries => {
                for (const entry of entries) {
                    if (entry.isIntersecting)
                        requestHomePage(entry.target);
                }
            }, { rootMargin: '0px 0px 180px 0px' });
            contentObserver.observe(sentinel);
        }
    }
    paintReviewButton(tab, cache);
    paintFeedPageLoading();
    pp651Refresh();
    if (!awaitingFriends && (cache.loaded || cache.error))
        for (const finish of initialFeedWaiters)
            finish();
    if (!awaitingFriends && !cache.loaded && !cache.error)
        void loadFeedPage(tab, cache);
}
function watchNewReviews() {
    const started = Date.now();
    let cursor;
    let busy = false;
    let nextCheck = started + 60000;
    let delay = 60000;
    const probe = async () => {
        if (busy || document.hidden || !navigator.onLine || navigation.page !== 'home' || Date.now() < nextCheck)
            return;
        busy = true;
        try {
            const position = cursor ? fs.startAfter(cursor) : fs.startAt(started);
            const snapshot = await fs.getDocsFromServer(fs.query(publicFeed, fs.orderBy('time', 'asc'), position, fs.limit(30)));
            const posts = snapshot.docs.map(activityPost);
            recentActivity = [...recentActivity, ...posts].sort(newest).slice(0, popularActivitySampleSize);
            for (const post of posts) {
                if (post.authorId !== scope && (post.type === 'review' ||
                    (socialState.following.has(post.authorId) && isSharedHomeStatus(post))))
                    arrivals.set(post.postId, post);
            }
            cursor = snapshot.docs.at(-1) ?? cursor;
            const active = pp655Tab;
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
    window.addEventListener('scroll', () => observeHomeDemand(), { passive: true });
    window.addEventListener('wheel', event => {
        if (!event.defaultPrevented && event.deltaY > Math.abs(event.deltaX) && !event.ctrlKey)
            observeHomeDemand(true);
    }, { passive: true });
    let homeDemandTouchY;
    window.addEventListener('touchstart', event => {
        homeDemandTouchY = event.touches.length === 1 ? event.touches[0].clientY : undefined;
    }, { passive: true });
    window.addEventListener('touchend', event => {
        if (homeDemandTouchY !== undefined && homeDemandTouchY - event.changedTouches[0]?.clientY > 30)
            observeHomeDemand(true);
        homeDemandTouchY = undefined;
    }, { passive: true });
    window.addEventListener('keydown', event => {
        if (!event.defaultPrevented && ['PageDown', 'End', 'ArrowDown'].includes(event.key) &&
            !event.target?.closest('input, textarea, select, [contenteditable], dialog'))
            observeHomeDemand(true);
    });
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
    if (!list || !updates.length || applying.has(tab) || cache.loading || homePullTab === tab || cache === mixedRefresh)
        return;
    if (tab === 'Friends' && updates.some(row => row.type === 'status')) {
        const updated = await refreshHomeFeed();
        if (updated && list.isConnected && pp655Tab === tab) {
            const acknowledged = accepted.get(tab) ?? new Set();
            for (const row of updates)
                acknowledged.add(row.postId);
            accepted.set(tab, acknowledged);
            paintReviewButton(tab, cacheFor(tab));
            await scrollToFeedTop(tab, list);
        }
        return;
    }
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
            if (expanded && row.authorId && expanded.has(row.authorId)) {
                const rows = expanded.get(row.authorId);
                if (!rows.some(item => item.postId === id))
                    rows.push(row);
            }
        }
        if (tab !== 'Popular')
            trimHomeFeedRows(cache.rows);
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
    catch (error) {
        console.warn('Apply new reviews', tab, errorCode(error));
    }
    finally {
        applying.delete(tab);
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
        const removedStatuses = new Set(readPref(deletedStatusKey, []));
        const privateReviews = readPref(reviewsKey, []);
        const privateStatuses = pp64events();
        const [platformSupported, hoursSupported] = await Promise.all([
            (privateReviews.some(row => row?.platform !== undefined) || privateStatuses.some(row => row.platform !== undefined))
                && checkPlayPlatformPublication(fs, db),
            (privateReviews.some(row => row?.postedReviewHoursTenths !== undefined) ||
                privateStatuses.some(row => row.postedStatusHoursTenths !== undefined)) && checkPostedHoursPublication(fs, db),
        ]);
        // A capability probe may outlast the current account/session.
        if (scope !== uid || auth.currentUser?.uid !== uid)
            return;
        const rows = [
            ...privateReviews.filter(x => x?.id && typeof x.name === 'string' && Array.isArray(x.weights) && Array.isArray(x.details) &&
                !deleted.has(x.id)).map(x => ({
                id: 'review:' + x.id, source: reviewsKey, type: 'review',
                name: x.name, time: x.saved, score: score(x), calculatedScore: calculatedScore(x), personalAdjustment: personalAdjustment(x), finalScore: score(x), note: x.note,
                ...(x.containsSpoilers === true ? { containsSpoilers: true } : {}),
                ...publishedPlayPlatform(x.platform, platformSupported),
                ...publishedHoursField('reviewHoursTenths', 'reviewHoursUpdatedAt', x.postedReviewHoursTenths, x.postedReviewHoursAt, hoursSupported),
                action: 'posted a review', gameId: gameKey(x), breakdown: pp667Breakdown(x),
            })),
            ...privateStatuses.filter(x => !removedStatuses.has(pp645id(x))).flatMap(x => {
                const id = pp645id(x);
                const tagged = isDeletionAwareStatusPost({
                    type: 'status', authorId: uid, postId: encodeURIComponent(uid + ':' + id),
                });
                const sharing = hasStatusFeedSharing();
                // A failed capability read must not overwrite an existing Home placement.
                if (tagged && x.feedShared === true && !sharing)
                    return [];
                return [{
                        id, source: eventsKey, type: 'status', name: x.name, time: x.time, score: 0,
                        ...statusTextProjection(x, sharing, tagged),
                        action: pp64word(x), gameId: x.gameId,
                        ...publishedPlayPlatform(x.platform, platformSupported),
                        ...(statusOffersPlayedHours(pp64word(x)) ? publishedHoursField('statusHoursTenths', 'statusHoursUpdatedAt', x.postedStatusHoursTenths, x.postedStatusHoursAt, hoursSupported) : {}),
                    }];
            }),
            ...[...deleted].map(id => ({
                id: 'review:' + id, source: deletedKey, type: 'delete',
                name: '', time: 0, score: 0, note: '', action: '', gameId: '',
            })),
            ...[...removedStatuses].map(id => ({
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
        const removedNow = [];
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
            const deletingStatus = source === deletedStatusKey;
            const section = deletingStatus || source === eventsKey ? 'activity' : 'reviews';
            const settings = activitySectionRef(fs, db, uid, section);
            try {
                const saved = await fs.runTransaction(db, transaction => deletingStatus ? removePublishedStatus(transaction, {
                    authorId: uid, id, intent: preference(deletedStatusKey), events: preference(eventsKey), publicCopy: ref,
                    ...(visibilityEnabled ? { protected: { settings, copy: fs.doc(settings, 'posts', postId) } } : {}),
                    timestamp: () => fs.serverTimestamp(), identify: entry => savedActivityStatusId(entry, gameKey), canonical: catalogCanonicalId,
                }) : applyActivityChange(transaction, {
                    post: ref, source: preference(source), expectedSource: sources.get(source) ?? null,
                    ...(visibilityEnabled ? { visibility: {
                            settings, archive: fs.doc(settings, 'posts', postId),
                            marker: fs.doc(db, 'apps', 'playprint', 'activityVisibility', postId),
                        } } : {}),
                    ...(source === reviewsKey ? { tombstones: preference(deletedKey), reviewId: id.slice('review:'.length) } : {}),
                    ...(source === eventsKey ? { statusGuard: { tombstones: preference(deletedStatusKey), id } } : {}),
                    ...(source === deletedKey ? {} : { payload: { ...base, ...payload } }),
                }));
                if (!saved)
                    continue; // Private sync will schedule publishing when the source is confirmed.
                confirmed.set(id, { source, signature });
                if (source === deletedKey)
                    removeCachedPost(postId);
                if (deletingStatus)
                    removedNow.push(id);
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
            if (removedNow.length)
                refreshOwnStatusDeletions(uid, removedNow, false);
            else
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
    invalidateGameReviews();
    refreshPublicExplore();
    refreshExploreReviews();
    invalidateExploreDiscovery();
    refreshExploreDiscovery(false);
    if (navigation.page === 'browse' && profileConnection.activeTab === 'Games')
        void pp651SearchRun();
    if (navigation.page === 'gameprofile')
        void pp654Community();
    if (navigation.page === 'publicprofile')
        refreshVisibleProfile();
    if (navigation.page === 'feedreview')
        void verifyExpandedReview();
    if (navigation.page === 'home' && pp655Tab === 'Friends')
        paintFriendsArePlaying(publicFeed, [], true);
    pp652FeedRender();
    pp652Schedule();
}
export function refreshExploreDiscovery(force = true) {
    if (navigation.page === 'browse')
        paintExploreDiscovery(publicFeed, force);
    if (publicFeed && (!scope || isInitialFollowGraphSettled()))
        for (const prepare of initialDiscoveryWaiters)
            prepare();
}
const initialDiscoveryWaiters = new Set();
export function waitForInitialDiscovery(signal) {
    return new Promise(resolve => {
        if (signal.aborted) {
            resolve();
            return;
        }
        const finish = () => {
            initialDiscoveryWaiters.delete(prepare);
            signal.removeEventListener('abort', finish);
            resolve();
        };
        const prepare = () => {
            initialDiscoveryWaiters.delete(prepare);
            void prepareExploreDiscovery(publicFeed).then(finish, finish);
        };
        signal.addEventListener('abort', finish, { once: true });
        if (publicFeed && (!scope || isInitialFollowGraphSettled()))
            prepare();
        else
            initialDiscoveryWaiters.add(prepare);
    });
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
    arrivals.delete(id);
    recentActivity = recentActivity.filter(row => row.postId !== id);
    for (const cache of caches.values())
        cache.rows.delete(id);
    pp652FeedRender();
}
export function refreshOwnStatusDeletions(uid, ids, refreshView = true) {
    if (uid !== scope || !ids.length)
        return;
    const deletedPosts = new Set(ids.map(id => encodeURIComponent(uid + ':' + id)));
    recentActivity = recentActivity.filter(row => !deletedPosts.has(row.postId || ''));
    for (const id of deletedPosts) {
        arrivals.delete(id);
        for (const cache of caches.values())
            cache.rows.delete(id);
    }
    invalidateGameReviews();
    if (!refreshView)
        return;
    if (navigation.page === 'gameprofile')
        void pp654Community();
    if (navigation.page === 'profile' || navigation.page === 'section')
        render();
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
    initialSharingCheck = !!scope;
    if (scope) {
        visit = readHomeVisit(sessionStorage, scope);
        resolveHomeVisit();
    }
    refreshExploreDiscovery(false);
    refreshExploreReviews();
    const detectSharing = async () => {
        const before = hasStatusFeedSharing();
        const after = await checkStatusFeedSharing(fs, db);
        const initial = initialSharingCheck;
        initialSharingCheck = false;
        if (initial || before !== after) {
            pp652FeedRender();
            if (scope && after)
                pp652Schedule();
        }
        else if (after)
            void refreshMixedHome();
    };
    void detectSharing();
    window.addEventListener('focus', () => { void detectSharing(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden)
        void refreshMixedHome(); });
    void activityVisibilityAvailable(fs, db).then(available => {
        if (!available)
            return;
        let last;
        fs.onSnapshot(activityVisibilitySignal(fs, db), { includeMetadataChanges: true }, snapshot => {
            if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites || !navigator.onLine) {
                if (last !== undefined || !navigator.onLine)
                    setExploreVisibilityLive(false);
                return;
            }
            const timestamp = snapshot.data()?.changedAt;
            const current = timestamp ? timestamp.seconds + ':' + timestamp.nanoseconds : '';
            setExploreVisibilityLive(true);
            if (last !== undefined && current !== last)
                refreshPublishedActivity();
            else if (last === undefined || navigation.page === 'browse')
                refreshExploreDiscovery(false);
            last = current;
        }, error => {
            setExploreVisibilityLive(false);
            console.warn('Activity visibility updates', errorCode(error));
        });
    }).catch(error => {
        setExploreVisibilityLive(false);
        console.warn('Activity visibility availability', errorCode(error));
    });
    window.addEventListener('offline', () => {
        setExploreVisibilityLive(false);
        refreshExploreDiscovery(false);
        refreshHomeFriendsCarousel();
    });
    if (navigation.page === 'gameprofile')
        void pp654Community();
    let reactionFrame = 0;
    new MutationObserver(() => {
        if (!reactionFrame)
            reactionFrame = requestAnimationFrame(() => {
                reactionFrame = 0;
                pp672Watch();
                paintFeedPageLoading();
            });
    }).observe(document.body, { childList: true, subtree: true });
    pp672Watch();
    window.addEventListener('online', () => {
        resolveHomeVisit();
        if (!hasStatusFeedSharing())
            void detectSharing();
        if (navigation.page === 'browse')
            refreshExploreDiscovery();
        pp652Schedule();
        if (navigation.page !== 'home')
            return;
        refreshHomeFriendsCarousel();
        const tab = pp655Tab;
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
    if (!list || pp655Tab === 'Popular' || applying.has(pp655Tab))
        return;
    const presentation = recentReviewPresentations.get(pp655Tab);
    const author = button.dataset.moreReviews;
    const reviews = presentation?.available.get(author);
    if (!presentation || !reviews)
        return;
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const recent = reviews.filter(review => review.time >= cutoff && isUnseenReview(review, 'public:' + review.authorId + ':' + review.postId, pp655Tab));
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
    document.addEventListener('click', event => {
        const target = event.target;
        if (target.closest('[data-popular-sort]'))
            openPopularSort();
        const openStack = target.closest('[data-home-review-stack-open]');
        const closeStack = target.closest('[data-home-review-stack-close]');
        if (openStack || closeStack)
            selectHomeStack((openStack || closeStack), !!closeStack);
        const moreReviews = target.closest('[data-more-reviews]');
        if (moreReviews)
            revealRecentReviews(moreReviews);
        if (target.closest('[data-feed-new]'))
            void applyNewReviews();
        if (target.closest('[data-feed-page]')) {
            const tab = pp655Tab;
            if (!publicFeed || (initialFeedFallback === tab && waitingForInitialFriends(tab))) {
                // Re-open a persistently stuck initial connection without clearing saved state.
                location.reload();
            }
            else {
                let cache = cacheFor(tab);
                if (initialFeedFallback === tab && cache.loading && !cache.loaded) {
                    // The first SDK request may still be unresolved after the startup
                    // deadline. Retry with a fresh cursor; a stale response stays isolated.
                    if (Date.now() - initialFeedRetriedAt < 6_000)
                        return;
                    initialFeedRetriedAt = Date.now();
                    caches.delete(tab);
                    cache = cacheFor(tab);
                }
                void loadFeedPage(tab, cache);
            }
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
        const owner = scope;
        if (b.disabled)
            return;
        b.disabled = true;
        try {
            const confirmed = await designConfirm('Delete this review?', 'This permanently removes the review from PlayPrint.', 'Delete review', true);
            if (!confirmed || scope !== owner || auth.currentUser?.uid !== owner)
                return;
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
            designNotice('Could not delete the review', 'Check your connection and try again.');
        }
        finally {
            b.disabled = false;
        }
    }, true);
    community.scheduleFeedSync = () => pp652Schedule();
}

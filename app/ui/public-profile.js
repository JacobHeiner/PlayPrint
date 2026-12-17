import { sharedActivityWithoutHours } from '../services/activity-sync.js';
import { collectionSections, profileSections, readSharedSection, sharedGames, readSharedLists } from '../services/profile-sections.js';
import { groups, tier } from '../domain/scoring.js';
import { catalogCanonicalId } from '../services/catalog.js';
import { latestActivityByGame } from '../domain/currently-playing.js';
import { scope } from '../services/auth.js';
import { newest } from '../domain/feed-order.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { pp63Stage } from './artwork.js';
import { brand } from './brand.js';
import { publicFeed } from '../services/community-feed.js';
import { db, edges, fs, loadPublicProfile, pp651Avatar, socialState } from '../services/profiles.js';
import { community } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { pp643slide, pp64renderGameLibrary, pp656Posts } from './activity.js';
import { esc, v61dialog } from './dom.js';
import { pp656Card } from './feed.js';
import { ico, pp64icons, pp64svg } from './icons.js';
import { pp64mark, pp64word, sharedProfileNavigation } from './profile.js';
import { favoriteView } from './favorites.js';
import { profilePlayingShelfGames } from '../domain/profile-playing-shelf.js';
import { currentlyPlayingShelf } from './currently-playing.js';
import { priorityProfileActivity, publishedPrimaryEventId } from '../domain/primary-game.js';
import { keepSharedCurrentStatus } from '../services/current-status-policy.js';
import { readActivityAudience } from '../services/activity-visibility.js';
import { isDeletionAwareStatusPost } from '../services/activity-sync.js';
import { loadProfileStatusPage } from '../services/currently-playing-cursor.js';
import { navigateBrowserBack, pushNextBrowserRoute, render } from './shell.js';
import { v6cover, v6game, v6SharedCollections, v6SharedRank, v6SharedRankLoading, resetSharedRank, resetSharedCollections, selectSharedCollection, selectSharedRank, openSharedCategoryDialog, shareTierList, setTierListLibraryLayout } from './tier-lists.js';
import { fmt, scoreStyle } from './reviews.js';
import { cartridgeLoading } from './cartridge-loading.js';
import { attachAchievementActions, avatarProgressMarkup, getAchievementProgression, publicAchievementCollectionMarkup, levelIndicatorMarkup } from './achievements.js';
import { isAchievementExperienceEnabled } from '../domain/achievement-release.js';
let pp689State = null;
let pp689Origin = null;
let pp689Section = '';
let pp689ActivityTab = 'Activity';
let pp689Sort = 'recent';
let pp689Epoch = 0;
function profileAudience(state, section) {
    return state.v?.visibility?.[section] || 'public';
}
function pp689PostKey(post) {
    return post.local ? post.id : 'public:' + post.authorId + ':' + (post.postId || post.gameId + ':' + post.time + ':' + post.type);
}
function pp689ReviewLink(post) {
    const id = pp689PostKey(post);
    pp656Posts.set(id, post);
    return `<button class="v6publicReview" data-656detail="${esc(id)}">Review</button>`;
}
function pp689CanView(audience, uid) {
    return !audience || audience === 'public' || (audience === 'friends' && !!socialState.following?.has(uid) && !!socialState.followers?.has(uid));
}
function pp689CanViewState(state, section) {
    return pp689CanView(profileAudience(state, section), state.id);
}
function pp689LoadPosts(state, type) {
    state.postsByType ||= {};
    state.postLoading ||= new Set();
    state.postErrors ||= new Set();
    state.postRequests ||= {};
    if (state.postsByType[type])
        return Promise.resolve(state.postsByType[type]);
    if (state.postRequests[type])
        return state.postRequests[type];
    state.postLoading.add(type);
    state.postErrors.delete(type);
    if (pp689State === state && navigation.page === 'publicprofile' &&
        (!pp689Section || pp689Section === (type === 'review' ? 'Reviews' : 'Play Activity') ||
            (type === 'status' && pp689Section === 'Backlog') || pp689Section === 'Rankings' || pp689Section === 'Statistics'))
        render();
    const section = type === 'review' ? 'reviews' : 'activity';
    const audience = profileAudience(state, section);
    const viewer = scope;
    const request = (async () => {
        let snapshot;
        if (audience === 'friends') {
            const archive = fs.collection(fs.doc(db, 'apps', 'playprint', 'profileSections', state.id, 'sections', section), 'posts');
            snapshot = await fs.getDocsFromServer(fs.query(archive, fs.orderBy('time', 'desc')));
        }
        else {
            snapshot = await fs.getDocsFromServer(fs.query(publicFeed, fs.where('authorId', '==', state.id), fs.where('type', '==', type), fs.orderBy('time', 'desc')));
        }
        if (type === 'status') {
            // Full history and its current-status projection stay separately represented.
            const activity = await readActivityAudience(fs, db, state.id, 'activity');
            if (scope !== viewer || activity.audience !== audience || activity.moving || !pp689CanViewState(state, 'activity'))
                return [];
            state.statusListGuards = activity.supersededPlayingIds;
        }
        const posts = snapshot.docs.map(doc => ({ ...sharedActivityWithoutHours(doc.data()), postId: doc.id }));
        const unique = [...new Map(posts.map(post => [post.postId, post])).values()];
        state.postsByType[type] = unique;
        state.posts = [...(state.postsByType?.review || []), ...(state.postsByType?.status || [])];
        return unique;
    })().catch(error => {
        state.postErrors.add(type);
        throw error;
    }).finally(() => {
        state.postLoading.delete(type);
        delete state.postRequests[type];
        if (pp689State === state && navigation.page === 'publicprofile' &&
            (!pp689Section || pp689Section === (type === 'review' ? 'Reviews' : 'Play Activity') ||
                (type === 'status' && pp689Section === 'Backlog') || pp689Section === 'Rankings' || pp689Section === 'Statistics'))
            render();
    });
    state.postRequests[type] = request;
    return request;
}
function pp689LoadShared(state, name) {
    state.sharedBySection ||= {};
    state.sharedErrors ||= new Set();
    state.sharedLoading ||= new Set();
    state.sharedRequests ||= {};
    if (Object.hasOwn(state.sharedBySection, name))
        return Promise.resolve(state.sharedBySection[name]);
    if (state.sharedRequests[name])
        return state.sharedRequests[name];
    state.sharedLoading.add(name);
    state.sharedErrors.delete(name);
    if (pp689State === state && navigation.page === 'publicprofile' &&
        (pp689Section === (name === 'tierLists' ? 'Rankings' : profileSections[name].label) || (!pp689Section && name === 'achievements')))
        render();
    const request = readSharedSection(fs, db, state.id, name).then(value => {
        state.sharedBySection[name] = value;
        state.shared = value;
        return value;
    }).catch(error => {
        state.sharedErrors.add(name);
        state.sharedError = true;
        throw error;
    }).finally(() => {
        state.sharedLoading.delete(name);
        delete state.sharedRequests[name];
        if (pp689State === state && navigation.page === 'publicprofile' &&
            (pp689Section === (name === 'tierLists' ? 'Rankings' : profileSections[name].label) || (!pp689Section && name === 'achievements')))
            render();
    });
    state.sharedRequests[name] = request;
    return request;
}
function pp689ClearStatusPreview(state) {
    delete state.statusPreview;
    delete state.statusPage;
    delete state.statusViewer;
    delete state.statusPreviewRequest;
    state.statusPreviewRestricted = false;
    state.statusPreviewError = false;
    state.statusPreviewLoading = false;
}
function pp689StatusVisible(state) {
    return pp689CanViewState(state, 'activity') && !state.statusPreviewRestricted &&
        (!state.statusPage || (state.statusViewer === scope && pp689CanView(state.statusPage.audience, state.id)));
}
function pp689LoadStatusPreview(state, more = false) {
    if (!pp689CanViewState(state, 'activity')) {
        pp689ClearStatusPreview(state);
        return Promise.resolve([]);
    }
    if (state.statusPreviewRequest)
        return state.statusPreviewRequest;
    if ((!more && state.statusPreview) || (more && state.statusPage && !state.statusPage.more))
        return Promise.resolve(state.statusPreview || []);
    const prior = more ? state.statusPage : undefined;
    const viewer = scope;
    const canView = (audience) => pp689State === state && scope === viewer &&
        pp689CanViewState(state, 'activity') && pp689CanView(audience, state.id);
    state.statusPreviewLoading = true;
    state.statusPreviewError = false;
    const request = loadProfileStatusPage(fs, db, publicFeed, state.id, canView, prior).then(page => {
        if (state.statusPreviewRequest !== request)
            return [];
        state.statusPreviewRestricted = !page;
        state.statusPage = page || undefined;
        state.statusViewer = page ? viewer : undefined;
        // The existing header continues to show only the newest status, independent of the shelf.
        state.statusPreview = page?.rows.slice(0, 1) || [];
        return state.statusPreview;
    }).catch(error => {
        if (state.statusPreviewRequest === request) {
            delete state.statusPreview;
            delete state.statusPage;
            delete state.statusViewer;
            state.statusPreviewError = true;
        }
        throw error;
    }).finally(() => {
        if (state.statusPreviewRequest !== request)
            return;
        state.statusPreviewLoading = false;
        delete state.statusPreviewRequest;
        if (pp689State === state && navigation.page === 'publicprofile' && !pp689Section) {
            const selector = '.ppProfilePlayingShelf .ppProfileShelfRail';
            const scroll = document.querySelector(selector)?.scrollLeft || 0;
            const focused = document.activeElement?.hasAttribute('data-currently-playing-more');
            render();
            const rail = document.querySelector(selector);
            if (rail)
                rail.scrollLeft = scroll;
            if (focused)
                (document.querySelector('[data-currently-playing-more]') || rail)?.focus({ preventScroll: true });
        }
    });
    state.statusPreviewRequest = request;
    return request;
}
function pp689Privacy(section, audience) {
    const label = section.toLowerCase();
    if (audience === 'friends')
        return `<p class="muted ppPrivacyMessage">This user's ${esc(label)} is visible to friends only.</p>`;
    return `<p class="muted ppPrivacyMessage">This user's ${esc(label)} is private.</p>`;
}
function pp689Retry(section) {
    return `<button class="plain pp689retry" data-689retry="${esc(section)}">Retry</button>`;
}
function pp689Loading(section) {
    return cartridgeLoading('Loading ' + section.toLowerCase());
}
function pp689Status(post) {
    return post.status || ({ 'Started playing': 'Playing', 'Still playing': 'Playing', 'Playing regularly': 'Playing Regularly', 'Resumed playing': 'Playing', 'Started playing again': 'Playing', 'Started replaying': 'Playing', 'Paused playing': 'Paused', Completed: 'Completed', Dropped: 'Dropped' }[post.action || ''] || '');
}
function pp689LatestStatusByGame(posts, guards) {
    const latest = latestActivityByGame(posts.map(post => ({ ...post, status: pp689Status(post) })), post => catalogCanonicalId(post.gameId, post.name));
    return new Map(latest.filter(post => keepSharedCurrentStatus(post, undefined, guards))
        .map(post => [catalogCanonicalId(post.gameId, post.name), post]));
}
function pp689GameGrid(ids, latest) {
    return `<div class="pp689GameGrid">${[...new Set(ids)].map(id => {
        const game = v6game(id), status = latest.get(catalogCanonicalId(id, game.name)), label = status ? pp64word({ ...status, status: pp689Status(status) }, true) : '';
        return `<button type="button" class="pp689GameTile" data-656game="${esc(id)}" data-name="${esc(game.name)}" aria-label="Open ${esc(game.name)}${label ? ', ' + esc(label) : ''}">${v6cover(id)}<span class="pp689GameTitle">${gameTitle(id, game.name)}</span>${status ? `<span class="pp689GameStatus" title="${esc(label)}" aria-hidden="true">${pp64mark(pp689Status(status))}</span>` : ''}</button>`;
    }).join('')}</div>`;
}
function pp689ActivityTabs() {
    const tabs = [
        ['Activity', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2'],
        ['My Games', pp64icons()[3]],
    ];
    return `<div class="pp64tabs pp689PublicActivityTabs" role="tablist" aria-label="Play Activity">${tabs.map(([label, icon]) => `<button type="button" role="tab" data-689activity-tab="${label}" class="${pp689ActivityTab === label ? 'chosen' : ''}" aria-selected="${pp689ActivityTab === label}" aria-pressed="${pp689ActivityTab === label}">${pp64svg(icon)}${label}</button>`).join('')}</div>`;
}
export function profileReviewRow(post, register = true) {
    const id = pp689PostKey(post), final = post.finalScore ?? post.score ?? 0;
    if (register)
        pp656Posts.set(id, post);
    return `<article class="reviewentry" data-profile-review-id="${esc(post.postId || '')}"><button class="reviewrow"${register ? ` data-656detail="${esc(id)}"` : ''} aria-label="Open review"><span class="reviewcover">${pp654Cover(post.gameId, post.name)}</span><span class="reviewtitle"><strong>${gameTitle(post.gameId, post.name || post.gameId)}</strong><small>${new Date(post.time).toLocaleDateString()}</small></span><span class="reviewscore"><span class="scoretile" style="${scoreStyle(final)}">${fmt(final)}</span></span><strong class="tierletter">${tier(final)}</strong><span>›</span></button></article>`;
}
function pp689ReviewHistory(posts, continued = false, register = true) {
    const rows = posts.filter(post => post.type === 'review').slice().sort((a, b) => {
        const scoreA = a.finalScore ?? a.score ?? 0, scoreB = b.finalScore ?? b.score ?? 0;
        return !continued && pp689Sort === 'highest' ? scoreB - scoreA : !continued && pp689Sort === 'lowest' ? scoreA - scoreB : continued ? newest(a, b) : b.time - a.time;
    });
    const sort = continued ? '<span class="muted">Newest first</span>' : `<span class="sortcompact"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M4 12h11M4 18h6"/></svg><select aria-label="Sort reviews" data-689sort-select><option value="recent" ${pp689Sort === 'recent' ? 'selected' : ''}>Newest first</option><option value="highest" ${pp689Sort === 'highest' ? 'selected' : ''}>Highest rated</option><option value="lowest" ${pp689Sort === 'lowest' ? 'selected' : ''}>Lowest rated</option></select></span>`;
    return `<div class="row reviewtoolbar"><span class="muted">${rows.length} reviews${continued ? ' loaded' : ''}</span>${sort}</div>${rows.map(post => profileReviewRow(post, register)).join('') || '<p class="muted">No reviews yet.</p>'}`;
}
function continuedRoute() {
    return pp689Section === 'Reviews' && navigation.routeKey.endsWith('/continued');
}
function continuedReviewBody(state, register = true) {
    const view = state.continuedReviews;
    if (view?.restricted || (view?.viewer !== undefined && view.viewer !== scope) ||
        (view?.page && !pp689CanView(view.page.audience, state.id)))
        return '<p class="muted">These reviews aren’t available.</p>';
    const rows = view?.page?.rows;
    if (!rows && !view?.error)
        return pp689Loading('reviews');
    return (rows ? pp689ReviewHistory(rows, true, register) : '') +
        (view?.error ? '<p class="muted" role="status">Couldn’t load more reviews.</p>' : '') +
        (view?.page?.more || view?.error ? `<div class="ppContinuedPagination"><button type="button" class="pp-button pp-button--secondary" data-continued-more ${view.pending ? 'disabled aria-busy="true"' : ''}>${view.pending ? 'Loading…' : view.error ? 'Try again' : 'Load more reviews'}</button></div>` : '');
}
function reviewSectionLayout(title, body) {
    return '<div class="profileview"><div class="sectionhead">' +
        '<button class="profileback" data-689back aria-label="Back">' + ico('Back') +
        '</button><h2>' + esc(title) + '</h2></div>' + body + '</div>';
}
export function continuedReviewDestination(author, page) {
    return reviewSectionLayout('Reviews', continuedReviewBody({
        id: author, continuedReviews: { viewer: scope, page },
    }, false));
}
function loadContinuedReviews(state) {
    const viewer = scope;
    const view = state.continuedReviews?.viewer === viewer ? (state.continuedReviews ?? { viewer }) : { viewer };
    state.continuedReviews = view;
    const current = () => pp689State === state && scope === viewer && navigation.page === 'publicprofile' && continuedRoute();
    return import('./review-continuation.js').then(({ loadAdditionalReviews }) => loadAdditionalReviews(state.id, view, current, audience => pp689CanView(audience, state.id), render));
}
export function openPublicReviewContinuation(id, profile, page) {
    pp689Origin = { page: 'home', scroll: window.scrollY };
    ++pp689Epoch;
    pp689State = { id, v: profile, continuedReviews: { viewer: scope, page } };
    pp689Section = 'Reviews';
    pp689Sort = 'recent';
    pushNextBrowserRoute();
    navigation.page = 'publicprofile';
    navigation.routeKey = `user:${id}/Reviews/continued`;
    render();
}
function pp689SharedTierLists(value) {
    return readSharedLists(value).map((list, index) => ({
        id: `shared-${index}`,
        name: list.title,
        tiers: Object.fromEntries(['S', 'A', 'B', 'C', 'D', 'F'].map(label => [label, list.groups.find(group => group.label === label)?.games || []])),
        pool: [],
    }));
}
function pp689Statistics() {
    const reviews = (pp689State?.posts || []).filter(post => post.type === 'review');
    const statuses = (pp689State?.posts || []).filter(post => post.type === 'status');
    const mean = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    const average = mean(reviews.flatMap(post => typeof post.score === 'number' ? [post.score] : []));
    const qualities = new Map();
    reviews.forEach(post => post.breakdown?.groups?.forEach((group, i) => {
        groups[i]?.items.forEach((label, j) => {
            const value = group.items?.[j];
            if (typeof value === 'number')
                qualities.set(label, [...(qualities.get(label) || []), value * 20]);
        });
    }));
    const qualityRows = [...qualities].map(([label, values]) => ({ label, value: mean(values) }))
        .sort((a, b) => b.value - a.value).slice(0, 6);
    const row = (label, value, color) => `<div class="pp670bar"><div class="row"><strong>${esc(label)}</strong><strong>${value.toFixed(1)}%</strong></div><div class="track"><i class="fill" style="display:block;width:${Math.max(0, Math.min(100, value))}%;background:${color}"></i></div></div>`;
    return `<div class="pp670stats"><h2>${esc(pp689State?.v?.displayName || 'Player')}'s gaming fingerprint</h2><div class="pp670metrics"><div><strong>${new Set(reviews.map(post => post.gameId)).size}</strong><small>Games reviewed</small></div><div><strong>${average === null ? 'N/A' : average.toFixed(1)}</strong><small>Average score</small></div><div><strong>${new Set(statuses.map(post => post.gameId)).size}</strong><small>Games in play activity</small></div></div><section><h3>Highest rated game qualities</h3><p class="muted">Based on individual category ratings shared with you.</p>${qualityRows.map(item => row(item.label, item.value, '#7662bd')).join('') || '<p class="muted">No shared detailed ratings yet.</p>'}</section></div>`;
}
function pp689Page() {
    const s = pp689State, back = '<button class="profileback" data-689back aria-label="Back">' + ico('Back') + '</button>';
    if (!s || !s.v)
        return '<div class="profileview">' + back + (s?.error
            ? '<p class="muted" role="alert">Unable to load this profile right now.</p>' + pp689Retry('Profile')
            : cartridgeLoading('Loading profile')) + '</div>';
    if (!isAchievementExperienceEnabled() && pp689Section === 'Achievements')
        pp689Section = '';
    const v = s.v, id = s.id, posts = s.posts || [], empty = '<p class="muted">No public information available yet.</p>';
    for (const post of posts)
        pp656Posts.set(pp689PostKey(post), post);
    if (pp689Section) {
        let body = empty;
        const sharedSection = pp689Section === 'Rankings' ? 'tierLists' : collectionSections.find(name => profileSections[name].label === pp689Section);
        const audience = (name) => profileAudience(s, name);
        const friendsOnlyMessage = (name, label = pp689Section) => pp689CanView(audience(name), id) ? '' : pp689Privacy(label, audience(name));
        if (sharedSection) {
            const shared = s.sharedBySection?.[sharedSection];
            const loading = s.sharedLoading?.has(sharedSection) || (sharedSection === 'tierLists' && s.postLoading?.has('review'));
            const failed = s.sharedErrors?.has(sharedSection) || (sharedSection === 'tierLists' && s.postErrors?.has('review'));
            const gameLinks = (ids) => ids.map(id => {
                const game = v6game(id);
                return '<button class="game row" data-656game="' + esc(id) + '" data-name="' + esc(game.name) +
                    '">' + gameTitle(id, game.name) + '</button>';
            }).join('');
            if (sharedSection === 'tierLists' && pp689Section === 'Rankings') {
                const lists = shared?.status === 'available' ? pp689SharedTierLists(shared.content.lists) : [];
                const tierMessage = !pp689CanViewState(s, 'tierLists') ? friendsOnlyMessage('tierLists') :
                    shared?.status === 'restricted' ? friendsOnlyMessage('tierLists') || 'This user’s tier lists are private.' : '';
                const rankingMessage = friendsOnlyMessage('reviews', 'Reviews');
                body = loading ? `<div class="v6">${v6SharedRankLoading()}${pp689Loading('Rankings')}</div>` :
                    (failed ? `<p class="muted">Unable to load rankings right now. ${pp689Retry('Rankings')}</p>` : '') +
                        v6SharedRank(s.postsByType?.review || [], lists, tierMessage, rankingMessage, s.v?.displayName || '');
            }
            else if (failed)
                body = '<p class="muted">Unable to load this section right now. ' + pp689Retry(pp689Section) + '</p>';
            else if (loading)
                body = pp689Loading(pp689Section);
            else if (!pp689CanViewState(s, sharedSection))
                body = friendsOnlyMessage(sharedSection);
            else if (shared?.status === 'restricted')
                body = friendsOnlyMessage(sharedSection) || '<p class="muted">Unable to load this section right now. ' + pp689Retry(pp689Section) + '</p>';
            else if (shared === null || shared === undefined)
                body = '<p class="muted">Nothing has been added yet.</p>';
            else {
                const content = shared.content;
                if (sharedSection === 'backlog') {
                    const games = sharedGames(content.games);
                    const latest = pp689CanViewState(s, 'activity') ? pp689LatestStatusByGame(s.postsByType?.status || [], s.statusListGuards) : new Map();
                    body = games.length ? `<div class="pp689SharedBacklog"><small class="pp689GameCount">${games.length} ${games.length === 1 ? 'game' : 'games'}</small>${pp689GameGrid(games, latest)}</div>` : '<p class="muted">Nothing has been added yet.</p>';
                }
                else {
                    body = (sharedSection === 'gameShelf' ?
                        v6SharedCollections(readSharedLists(content.lists)) :
                        readSharedLists(content.lists).map(list => '<section><h3>' + esc(list.title) + '</h3>' +
                            list.groups.map(group => (group.label ? '<h4>' + esc(group.label) + '</h4>' : '') +
                                gameLinks(group.games)).join('') + '</section>').join('')) || '<p class="muted">Nothing has been added yet.</p>';
                }
            }
        }
        else if (pp689Section === 'Reviews') {
            if (continuedRoute() && pp689CanViewState(s, 'reviews'))
                return reviewSectionLayout('Reviews', continuedReviewBody(s));
            if (!pp689CanViewState(s, 'reviews'))
                body = friendsOnlyMessage('reviews');
            else if (continuedRoute())
                body = continuedReviewBody(s);
            else if (s.postLoading?.has('review'))
                body = pp689Loading('reviews');
            else if (s.postErrors?.has('review'))
                body = '<p class="muted">Unable to load reviews right now. ' + pp689Retry('Reviews') + '</p>';
            else
                body = pp689ReviewHistory(s.postsByType?.review || []);
        }
        else if (pp689Section === 'Rankings') {
            body = v6SharedRank(s.postsByType?.review || [], [], 'Unable to load tier lists.', friendsOnlyMessage('reviews', 'Reviews'));
        }
        else if (pp689Section === 'Statistics') {
            const blocked = ['statistics', 'reviews', 'activity'].find(name => !pp689CanViewState(s, name));
            const privacy = blocked ? pp689Privacy('Statistics', audience(blocked)) : '';
            body = privacy || (s.postLoading?.has('review') || s.postLoading?.has('status') ? pp689Loading('statistics') :
                s.postErrors?.has('review') || s.postErrors?.has('status') ? '<p class="muted">Unable to load statistics right now. ' + pp689Retry('Statistics') + '</p>' : pp689Statistics());
        }
        else if (pp689Section === 'Playprint') {
            const reviewCount = Number(v.reviewCount) || 0;
            body = friendsOnlyMessage('reviews') || (typeof v.artwork === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.artwork)
                ? `<article class="pp689PlayPrintCard"><div class="pp689PlayPrintBrand">${brand}</div><div class="pp689PlayPrintFormation"><img class="pp651art" src="${esc(v.artwork)}" alt="${esc(v.displayName || 'Player')}'s complete PlayPrint formation"></div><div class="pp689PlayPrintMeta"><strong>${pp63Stage(reviewCount)}</strong><span>${reviewCount.toLocaleString()} ${reviewCount === 1 ? 'review' : 'reviews'}</span></div></article>`
                : empty);
        }
        else if (pp689Section === 'Play Activity') {
            if (!pp689CanViewState(s, 'activity'))
                body = friendsOnlyMessage('activity');
            else if (s.postLoading?.has('status'))
                body = pp689ActivityTabs() + pp689Loading('play activity');
            else if (s.postErrors?.has('status'))
                body = pp689ActivityTabs() + '<p class="muted">Unable to load play activity right now. ' + pp689Retry('Play Activity') + '</p>';
            else {
                const posts = (s.postsByType?.status || []).slice().sort((a, b) => b.time - a.time);
                const content = pp689ActivityTab === 'My Games'
                    ? pp64renderGameLibrary(posts.map(post => ({ ...post, status: pp689Status(post) })), `public:${s.id}`, false, s.statusListGuards)
                    : posts.map(post => pp656Card(post)).join('') || '<p class="muted">No play activity yet.</p>';
                body = `<div class="pp689ActivityView">${pp689ActivityTabs()}<div class="pp689ActivityContent">${content}</div></div>`;
            }
        }
        else if (pp689Section === 'Achievements') {
            const shared = s.sharedBySection?.achievements;
            body = friendsOnlyMessage('achievements') || (s.sharedLoading?.has('achievements')
                ? pp689Loading('achievements')
                : s.sharedErrors?.has('achievements')
                    ? '<p class="muted">Unable to load achievements right now. ' + pp689Retry('Achievements') + '</p>'
                    : publicAchievementCollectionMarkup(id, shared?.status === 'available'
                        ? getAchievementProgression(shared.content.progression) : null));
        }
        return ('<div class="profileview"><div class="sectionhead">' +
            back +
            '<h2>' +
            esc(pp689Section === 'Playprint' ? `${v.displayName || 'Player'}'s PlayPrint` : pp689Section) +
            '</h2></div>' +
            body +
            '</div>');
    }
    const follow = id === scope ? '' : '<button class="pp651follow ' +
        (socialState.following.has(id) ? 'on' : '') + '" data-651follow="' + esc(id) + '">' +
        (socialState.following.has(id) ? 'Following' : 'Follow') + '</button>';
    const statusVisible = pp689StatusVisible(s);
    const statusEvents = latestActivityByGame((statusVisible ? s.statusPage?.rows || [] : []).map(post => ({
        ...post, name: post.name || '', status: pp689Status(post),
    })), post => catalogCanonicalId(post.gameId, post.name));
    const identify = (post) => publishedPrimaryEventId(s.id, post.postId);
    const statusGuards = s.statusPage?.supersededPlayingIds;
    const keepStatus = (post) => keepSharedCurrentStatus(post, undefined, statusGuards);
    const eligible = (post) => isDeletionAwareStatusPost(post) && keepStatus(post);
    const legacy = statusVisible ? s.statusPreview?.[0] : undefined;
    const legacyStatus = legacy ? pp689Status(legacy) : '';
    // Preserve the old, single-entry authorized preview as fallback only; the new priorities
    // use verified status posts and do not promote unverified legacy copies.
    const olderThanKnown = legacy && statusEvents.some(post => catalogCanonicalId(post.gameId, post.name) === catalogCanonicalId(legacy.gameId, legacy.name) &&
        (post.time > legacy.time || (post.time === legacy.time && (post.postId || '') > (legacy.postId || ''))));
    const previousPreview = legacy && keepStatus({ ...legacy, status: legacyStatus }) && !olderThanKnown && (legacyStatus === 'Playing' || Date.now() - legacy.time < 172800000)
        ? { ...legacy, name: legacy.name || '', status: legacyStatus } : undefined;
    const currentStatus = priorityProfileActivity(statusEvents, s.statusPage?.primaryGame, identify, eligible) || previousPreview;
    const statusCard = currentStatus ? `<button class="pp64status" data-656game="${esc(currentStatus.gameId)}" data-name="${esc(currentStatus.name)}">${pp64mark(currentStatus.status)}<span class="pp688statusText"><strong class="pp688action">${esc(pp64word(currentStatus, true) || 'Currently playing')}</strong><span class="pp688viewport"><strong class="pp688title">${gameTitle(currentStatus.gameId, currentStatus.name)}</strong></span></span></button>` : '';
    const statusLoading = statusVisible && s.statusPreviewLoading && !s.statusPreview ? '<p class="muted">Loading Currently Playing…</p>' : '';
    const statusFailure = statusVisible && s.statusPreviewError && !s.statusPreview ? `<p class="muted">Currently Playing is unavailable. ${pp689Retry('Current Play')}</p>` : '';
    const playingShelf = statusVisible ? currentlyPlayingShelf(profilePlayingShelfGames(statusEvents, s.statusPage?.primaryGame, identify, eligible), { more: s.statusPage?.more, loading: s.statusPreviewLoading, error: s.statusPreviewError }) : '';
    const achievementShared = s.sharedBySection?.achievements;
    const achievementProgression = pp689CanViewState(s, 'achievements') && achievementShared?.status === 'available'
        ? getAchievementProgression(achievementShared.content.progression) : null;
    const lifetimeXP = achievementProgression?.lifetimeXP;
    return '<div class="profileview pp689public">' + back +
        '<div class="row" style="justify-content:flex-start;gap:14px"><button class="pp64avatarButton ppAchievementAvatarButton" data-689photo aria-label="View profile picture">' + avatarProgressMarkup(pp651Avatar(v), lifetimeXP) + '</button><div class="pp64profileIdentity" style="flex:1;min-width:0"><div class="ppAchievementProfileName"><h2 style="font-size:22px">' + esc(v.displayName || 'Player') + '</h2></div><div class="pp643bio">' + esc(v.bio || '') + '</div><div class="ppAchievementProfileLevel">' + levelIndicatorMarkup(lifetimeXP) + '</div></div>' + follow + '</div>' +
        statusCard + statusLoading + statusFailure +
        '<div class="profileCounters"><div class="profileCounter" role="button" tabindex="0" data-689section="Reviews"><strong>' +
        esc(v.reviewCount || 0) + '</strong><span>Reviews</span></div>' +
        ['Following', 'Followers'].map((k, i) => '<div class="profileCounter" role="button" tabindex="0" data-651list="' + k + '" data-uid="' + esc(id) + '"><strong>' + (s.counts?.[i] ?? '…') + '</strong><span>' + k + '</span></div>').join('') +
        '</div>' + sharedProfileNavigation(false) + favoriteView(v.favorites || [], false) + playingShelf + '</div>';
}
export function refreshVisibleProfile() {
    const state = pp689State;
    if (navigation.page !== 'publicprofile' || !state || !state.v)
        return;
    pp689ClearStatusPreview(state);
    if (!pp689Section) {
        if (pp689CanViewState(state, 'activity'))
            void pp689LoadStatusPreview(state).catch(() => { });
        render();
    }
}
export async function pp651Open(id, refresh = false) {
    if (!db)
        return;
    document.querySelectorAll('dialog.pp651dialog[open]').forEach((d) => d.close());
    if (navigation.page !== 'publicprofile')
        pp689Origin = { page: navigation.page, scroll: window.scrollY };
    const sameProfile = pp689State?.id === id;
    pp689State = refresh && sameProfile
        ? { ...pp689State, error: undefined, v: pp689State.v, counts: pp689State.counts }
        : { id };
    const state = pp689State;
    pp689ClearStatusPreview(state);
    if (!refresh) {
        pp689Section = '';
        pp689ActivityTab = 'Activity';
        pp689Sort = 'recent';
        resetSharedRank();
        resetSharedCollections();
    }
    const seq = ++pp689Epoch;
    navigation.page = 'publicprofile';
    navigation.routeKey = `user:${id}${pp689Section ? '/' + pp689Section : ''}`;
    render();
    if (!refresh) {
        window.scrollTo(0, 0);
        pp643slide();
    }
    try {
        const [profile, following, followers] = await Promise.allSettled([
            loadPublicProfile(id, true),
            fs.getCountFromServer(fs.query(edges, fs.where('from', '==', id))),
            fs.getCountFromServer(fs.query(edges, fs.where('to', '==', id))),
        ]);
        if (seq !== pp689Epoch || pp689State !== state)
            return;
        if (profile.status === 'rejected')
            throw profile.reason;
        if (!profile.value) {
            state.error = 'Profile unavailable.';
            if (navigation.page === 'publicprofile')
                render();
            return;
        }
        state.v = profile.value;
        state.counts = [
            following.status === 'fulfilled' ? following.value.data().count : 0,
            followers.status === 'fulfilled' ? followers.value.data().count : 0,
        ];
        state.error = undefined;
        if (pp689CanViewState(state, 'activity'))
            void pp689LoadStatusPreview(state).catch(() => { });
        if (isAchievementExperienceEnabled() && pp689CanViewState(state, 'achievements'))
            void pp689LoadShared(state, 'achievements').catch(() => { });
        if (navigation.page === 'publicprofile')
            render();
    }
    catch {
        if (seq === pp689Epoch && pp689State === state) {
            state.error = 'Unable to load profile.';
            if (navigation.page === 'publicprofile')
                render();
        }
    }
}
export async function loadInitialPublicProfile(id, routeKey) {
    if (!db)
        return false;
    if (routeKey.includes('/')) {
        // A restored section has its own route/tab state. Keep it instead of
        // replacing it with the profile overview during bootstrap.
        await restorePublicProfileHistory(routeKey);
        return pp689State?.id === id && !!(pp689State.v || pp689State.error);
    }
    await pp651Open(id);
    return pp689State?.id === id && !!(pp689State.v || pp689State.error);
}
export function showInitialProfileFailure(id) {
    if (navigation.page !== 'publicprofile')
        return;
    if (pp689State?.id !== id)
        pp689State = { id };
    if (!pp689State.v) {
        pp689State.error = 'Unable to load profile.';
        render();
    }
}
export function restorePublicProfileHistory(key) {
    const path = key.startsWith('user:') ? key.slice('user:'.length).split('/') : [];
    const id = path[0] || '';
    if (!id)
        return;
    pp689Section = path[1] || '';
    const sameProfile = pp689State?.id === id;
    if (!sameProfile)
        resetSharedRank();
    if (pp689Section === 'Rankings') {
        if (path[2] === 'category')
            selectSharedRank('cat', 'library');
        else if (path[2] === 'list') {
            let list = 'auto';
            try {
                list = decodeURIComponent(path[3] || 'auto');
            }
            catch { }
            selectSharedRank('tier', list);
        }
        else
            selectSharedRank('tier', 'library');
    }
    if (sameProfile) {
        if (!pp689Section)
            refreshVisibleProfile();
        else {
            render();
            if (continuedRoute() && !pp689State?.continuedReviews?.page && pp689State)
                return loadContinuedReviews(pp689State);
        }
        return;
    }
    const opening = pp651Open(id);
    pp689Section = path[1] || '';
    navigation.routeKey = key;
    if (pp689Section === 'Rankings') {
        if (path[2] === 'category')
            selectSharedRank('cat', 'library');
        else if (path[2] === 'list') {
            let list = 'auto';
            try {
                list = decodeURIComponent(path[3] || 'auto');
            }
            catch { }
            selectSharedRank('tier', list);
        }
        else
            selectSharedRank('tier', 'library');
    }
    render();
    return opening.then(() => {
        if (pp689State?.id === id && pp689Section)
            return pp689LoadSection(pp689State, pp689Section);
    });
}
function pp689LoadSection(state, section) {
    const jobs = [];
    if (section === 'Reviews' && pp689CanViewState(state, 'reviews')) {
        if (continuedRoute())
            jobs.push(loadContinuedReviews(state));
        else
            jobs.push(pp689LoadPosts(state, 'review'));
    }
    if (section === 'Rankings') {
        if (pp689CanViewState(state, 'tierLists'))
            jobs.push(pp689LoadShared(state, 'tierLists'));
        if (pp689CanViewState(state, 'reviews'))
            jobs.push(pp689LoadPosts(state, 'review'));
    }
    if (section === 'Play Activity' && pp689CanViewState(state, 'activity'))
        jobs.push(pp689LoadPosts(state, 'status'));
    if (isAchievementExperienceEnabled() && section === 'Achievements' && pp689CanViewState(state, 'achievements'))
        jobs.push(pp689LoadShared(state, 'achievements'));
    if (section === 'Statistics') {
        if (pp689CanViewState(state, 'reviews'))
            jobs.push(pp689LoadPosts(state, 'review'));
        if (pp689CanViewState(state, 'activity'))
            jobs.push(pp689LoadPosts(state, 'status'));
    }
    const sharedName = collectionSections.find(name => profileSections[name].label === section);
    if (sharedName && pp689CanViewState(state, sharedName))
        jobs.push(pp689LoadShared(state, sharedName));
    if (section === 'Backlog' && pp689CanViewState(state, 'activity'))
        jobs.push(pp689LoadPosts(state, 'status'));
    return Promise.allSettled(jobs).then(() => {
        if (pp689State === state && navigation.page === 'publicprofile' && pp689Section === section)
            render();
    });
}
export function attachPublicProfileActions() {
    community.publicProfile = pp689Page;
    attachAchievementActions(render, 'public');
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-continued-more]');
        if (!button || button.disabled || navigation.page !== 'publicprofile' || !continuedRoute() || !pp689State)
            return;
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        button.textContent = 'Loading…';
        void loadContinuedReviews(pp689State);
    });
    window.addEventListener('focus', () => {
        const state = pp689State;
        if (navigation.page === 'publicprofile' && !pp689Section && state?.v && !state.statusPreviewRequest)
            refreshVisibleProfile();
    });
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-currently-playing-open],[data-currently-playing-more]');
        const state = pp689State;
        if (!button || !state || navigation.page !== 'publicprofile' || pp689Section || !pp689StatusVisible(state))
            return;
        if (button.hasAttribute('data-currently-playing-more')) {
            if (!state.statusPreviewLoading) {
                button.textContent = 'Loading…';
                button.setAttribute('aria-busy', 'true');
                void pp689LoadStatusPreview(state, true).catch(() => { });
            }
            return;
        }
        button.closest('.profileview')?.querySelector('.profilegrid [data-689section="Play Activity"]')?.click();
    });
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-689back],[data-689section],[data-689sort],[data-689photo],[data-689retry],[data-689activity-tab]');
        if (!b || navigation.page !== 'publicprofile')
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (b.hasAttribute('data-689photo')) {
            const d = v61dialog('<div class="pp689zoom">' + pp651Avatar(pp689State.v) + '</div>');
            d.classList.add('pp689photo');
            d.onclick = () => d.close();
            return;
        }
        if (b.hasAttribute('data-689back')) {
            if (navigateBrowserBack())
                return;
            if (pp689Section) {
                pp689Section = '';
                navigation.routeKey = `user:${pp689State?.id || ''}`;
            }
            else {
                navigation.page = pp689Origin?.page || 'home';
                navigation.routeKey = '';
                ++pp689Epoch;
            }
            render();
            window.scrollTo(0, navigation.page === 'publicprofile' ? 0 : pp689Origin?.scroll || 0);
            pp643slide(true);
            return;
        }
        if (b.hasAttribute('data-689retry')) {
            const retry = b.dataset['689retry'];
            if (retry === 'Profile') {
                if (!db)
                    location.reload();
                else
                    void pp651Open(pp689State.id, true);
                return;
            }
            if (retry === 'Current Play') {
                if (pp689State && pp689CanViewState(pp689State, 'activity')) {
                    pp689ClearStatusPreview(pp689State);
                    void pp689LoadStatusPreview(pp689State).catch(() => { });
                }
                render();
                return;
            }
            if (pp689State) {
                const state = pp689State;
                if (retry === 'Rankings') {
                    if (state.sharedErrors?.has('tierLists'))
                        delete state.sharedBySection?.tierLists;
                    if (state.postErrors?.has('review'))
                        delete state.postsByType?.review;
                    void pp689LoadSection(state, 'Rankings');
                }
                else {
                    const sharedName = collectionSections.find(section => profileSections[section].label === retry);
                    const postType = retry === 'Reviews' ? 'review' : retry === 'Play Activity' || retry === 'Statistics' ? null : undefined;
                    if (sharedName)
                        delete state.sharedBySection?.[sharedName];
                    if (postType === 'review')
                        delete state.postsByType?.review;
                    if (retry === 'Play Activity' || retry === 'Statistics')
                        delete state.postsByType?.status;
                    if (retry === 'Statistics')
                        delete state.postsByType?.review;
                    void pp689LoadSection(state, retry);
                }
                render();
            }
            return;
        }
        if (b.hasAttribute('data-689activity-tab')) {
            pp689ActivityTab = b.dataset['689activityTab'] === 'My Games' ? 'My Games' : 'Activity';
            render();
            return;
        }
        if (b.hasAttribute('data-689sort'))
            pp689Sort = b.dataset['689sort'];
        else {
            pp689Section = b.dataset['689section'];
            if (pp689Section === 'Play Activity')
                pp689ActivityTab = 'Activity';
            navigation.routeKey = `user:${pp689State?.id || ''}/${pp689Section}`;
            if (pp689Section === 'Rankings')
                resetSharedRank();
            if (pp689Section === 'Game Shelf')
                resetSharedCollections();
        }
        render();
        window.scrollTo(0, 0);
        pp643slide();
        if (pp689State && pp689Section)
            pp689LoadSection(pp689State, pp689Section);
    }, true);
    document.addEventListener('change', event => {
        const select = event.target.closest('[data-689category], [data-689sort-select]');
        if (!select || navigation.page !== 'publicprofile')
            return;
        if (select.hasAttribute('data-689sort-select'))
            pp689Sort = select.value;
        else
            selectSharedRank(undefined, undefined, select.value);
        render();
    });
    document.addEventListener('click', event => {
        const collection = event.target.closest('[data-689collection]');
        if (collection && navigation.page === 'publicprofile' && pp689Section === 'Game Shelf') {
            event.preventDefault();
            event.stopImmediatePropagation();
            selectSharedCollection(collection.dataset['689collection'] === 'back' ? '' : collection.dataset['689collection']);
            render();
            window.scrollTo(0, 0);
            return;
        }
        const button = event.target.closest('[data-689category-open],[data-689sharelist],[data-689libraryview],[data-689rankmode],[data-689tierlist]');
        if (!button || navigation.page !== 'publicprofile' || pp689Section !== 'Rankings')
            return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (button.hasAttribute('data-689category-open')) {
            openSharedCategoryDialog();
            return;
        }
        if (button.dataset['689sharelist']) {
            shareTierList(button.dataset['689sharelist']);
            return;
        }
        if (button.dataset['689libraryview']) {
            setTierListLibraryLayout(button.dataset['689libraryview']);
            render();
            return;
        }
        const mode = button.dataset['689rankmode'] || 'tier';
        const list = button.dataset['689tierlist'];
        selectSharedRank(mode, list);
        const base = `user:${pp689State?.id || ''}/Rankings`;
        navigation.routeKey = mode === 'cat'
            ? `${base}/category`
            : list && list !== 'library'
                ? `${base}/list/${encodeURIComponent(list)}`
                : base;
        render();
    }, true);
}

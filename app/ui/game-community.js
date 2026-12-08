import { reportedPlaytimeForEdition } from '../services/reported-playtime.js';
import { paintAverageTimePlayed } from './community-play-stats.js';
import { coverUrl } from '../domain/game-metadata.js';
import { scoreHistory } from '../domain/game-reviews.js';
import { gameReviewsFor, personalGameScore, reviewsForGame } from '../services/game-reviews.js';
import { loadFriendGameActivity } from '../services/friend-game-activity.js';
import { score } from '../domain/scoring.js';
import { gate, scope } from '../services/auth.js';
import { gameFor, pp660Register } from '../services/catalog.js';
import { pp652Add, publicFeed } from '../services/community-feed.js';
import { recommendationGame } from '../services/recommendation-catalog.js';
import { writePref } from '../services/preferences.js';
import { fs, pp651SearchRun, socialState } from '../services/profiles.js';
import { navigation } from '../state/navigation.js';
import { reviewLibrary } from '../state/review-library.js';
import { reviewSession } from '../state/review-session.js';
import { pp643slide, pp64update } from './activity.js';
import { pp654Backlog, pp656Add } from './backlog.js';
import { paintGameMetadata, pp654Open } from './discovery.js';
import { esc, pp644date, v61dialog } from './dom.js';
import { openGameBoxViewer } from './game-box-viewer.js';
import { pp656Card } from './feed.js';
import { beginSharedReview, fmt, ringReveal, scoreStyle } from './reviews.js';
import { navigateBrowserBack, pushNextBrowserRoute, render } from './shell.js';
import { v623svg, v6col, v6collections, v6game, v6id, v6save } from './tier-lists.js';
import { cartridgeLoading, replaceLoadingContent } from './cartridge-loading.js';
import { pp651Open } from './public-profile.js';
import { communityReviewAchievementSignal, friendReviewComparisonSignal } from '../domain/social-achievements.js';
import { recordAchievementActivity } from '../services/achievement-store.js';
import { pp652PermittedFriendReviewsForGame } from '../services/community-feed.js';
let pp654Epoch = 0;
let history = [];
let gameIds;
let visibleReviews = null;
function communityViewKey(gameId) {
    return `${scope || 'guest'}:${gameId}`;
}
function paintCommunityReviews(posts, key) {
    const el = document.querySelector('#pp654community');
    const view = visibleReviews;
    if (!el || !view || view.key !== key || communityViewKey(navigation.pp654Game?.id || '') !== key)
        return;
    const tab = navigation.pp654Tab === 'Friends' ? 'Friends' : 'Global';
    const rows = tab === 'Friends' ? posts.filter(row => !!row.authorId && socialState.following.has(row.authorId)) : posts;
    const shown = view.shown[tab];
    const html = (rows.slice(0, shown).map(row => pp656Card(row)).join('') || '<p class="muted">No reviews here yet.</p>') +
        (shown < rows.length ? '<button type="button" data-game-more>Load more reviews</button>' : '') +
        '<p class="muted">' + posts.length + (posts.length === 1 ? ' community review' : ' community reviews') + '</p>';
    replaceLoadingContent(el, html);
    el.querySelector('[data-game-more]')?.addEventListener('click', () => {
        if (visibleReviews !== view || !el.isConnected || navigation.pp654Tab !== tab)
            return;
        view.shown[tab] += 20;
        paintCommunityReviews(posts, key);
    });
}
export function selectCommunityTab(tab) {
    if (navigation.pp654Tab === tab)
        return false;
    navigation.pp654Tab = tab;
    document.querySelectorAll('[data-654tab]').forEach(button => {
        const chosen = button.dataset['654tab'] === tab;
        button.classList.toggle('chosen', chosen);
        button.setAttribute('aria-selected', String(chosen));
    });
    const key = navigation.pp654Game ? communityViewKey(navigation.pp654Game.id) : '';
    if (visibleReviews?.key === key)
        paintCommunityReviews(visibleReviews.posts, key);
    return true;
}
function friendStatusName(status) {
    return ({ Playing: 'Currently Playing', 'Playing Regularly': 'Playing Regularly', Paused: 'Paused', Completed: 'Recently Completed', Stopped: 'Stopped' })[status];
}
function friendStatusIcon(status) {
    const shapes = {
        Playing: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
        'Playing Regularly': '<path d="M17 2l4 4-4 4M21 6H7a4 4 0 0 0-4 4v2M7 22l-4-4 4-4M3 18h14a4 4 0 0 0 4-4v-2"/>',
        Paused: '<path d="M8 5v14M16 5v14"/>',
        Completed: '<path d="m5 12 4 4L19 6"/>',
        Stopped: '<path d="M6 6h12v12H6z" fill="currentColor" stroke="none"/>',
    };
    return `<span class="pp9friendStatus pp9friendStatus-${status.toLowerCase().replaceAll(' ', '-')}" aria-hidden="true"><svg viewBox="0 0 24 24">${shapes[status]}</svg></span>`;
}
function friendActivitySection(rows) {
    if (!rows.some(row => row.status === 'Playing' || row.status === 'Playing Regularly'))
        return '';
    return '<section class="pp9friendActivity" aria-label="Friend Activity"><div class="pp9friendHeading"><h3>Friend Activity</h3>' +
        '<small>' + rows.length + (rows.length === 1 ? ' friend' : ' friends') + '</small></div><div class="pp9friendRail" aria-label="Friends playing this game">' +
        rows.map(row => `<button type="button" class="pp9friendButton" data-pp9friend="${esc(row.uid)}" data-status="${esc(row.status)}" data-name="${esc(row.name)}" data-time="${row.time ?? ''}" aria-label="${esc(row.name)}, ${esc(friendStatusName(row.status))}" aria-haspopup="dialog"><span class="pp9friendAvatar">${row.avatar}${friendStatusIcon(row.status)}</span></button>`).join('') +
        '</div></section>';
}
function openFriendActivity(button) {
    const status = button.dataset.status;
    if (!['Playing', 'Playing Regularly', 'Paused', 'Completed', 'Stopped'].includes(status))
        return;
    const avatar = button.querySelector('.pp64avatar')?.outerHTML || '';
    const time = Number(button.dataset.time);
    const date = Number.isFinite(time) && time > 0 ? '<small class="pp9friendDate">Updated ' + esc(pp644date(time)) + '</small>' : '';
    const dialog = v61dialog('<div class="pp9friendPopupAvatar">' + avatar + '</div><h3>' + esc(button.dataset.name || 'Player') +
        '</h3><div class="pp9friendPopupStatus">' + friendStatusIcon(status) + '<span>' + esc(friendStatusName(status)) + '</span></div>' +
        date + '<button class="pp64primary pp9viewProfile" data-651open="' + esc(button.dataset.pp9friend || '') + '">View Profile</button><button data-close>Close</button>');
    dialog.classList.add('pp64dialog', 'pp9friendDialog');
    dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
    dialog.querySelector('[data-651open]')?.addEventListener('click', event => {
        event.preventDefault();
        const uid = button.dataset.pp9friend;
        dialog.close();
        if (uid)
            void pp651Open(uid);
    });
}
export async function pp654Community() {
    const el = document.querySelector('#pp654community');
    const game = navigation.pp654Game;
    if (!el || !game || !publicFeed)
        return;
    el.dataset.loaded = '1';
    const key = communityViewKey(game.id);
    const epoch = ++pp654Epoch;
    const friendSection = document.getElementById('pp654friendActivity');
    const played = document.querySelector('[data-game-average-playtime]');
    if (played)
        paintAverageTimePlayed(played);
    if (friendSection)
        friendSection.innerHTML = '';
    visibleReviews = null;
    history = [];
    gameIds = undefined;
    const scoreEl = document.querySelector('#pp656communityscore');
    const historyButton = document.querySelector('[data-665history]');
    if (historyButton)
        historyButton.disabled = true;
    if (scoreEl) {
        scoreEl.textContent = '…';
        scoreEl.classList.remove('pp654unreviewed');
        scoreEl.style.cssText = '';
    }
    const support = document.getElementById('pp656communitySupport');
    if (support)
        support.textContent = '\u00a0';
    replaceLoadingContent(el, cartridgeLoading('Loading community reviews'));
    try {
        const { ids, evidenceIds, evidencePosts, metadataGame, posts: all, statusPosts } = await reviewsForGame(game, true);
        if (epoch !== pp654Epoch || !el.isConnected)
            return;
        gameIds = ids;
        if (played && fs && publicFeed) {
            const active = () => epoch === pp654Epoch && played.isConnected &&
                navigation.page === 'gameprofile' && communityViewKey(navigation.pp654Game?.id || '') === key;
            void reportedPlaytimeForEdition(fs, publicFeed.firestore, game.id, game.name, [...all, ...statusPosts], active)
                .then(stats => { if (active())
                paintAverageTimePlayed(played, stats); });
        }
        void loadFriendGameActivity(ids, statusPosts).then(rows => {
            if (epoch !== pp654Epoch || !el.isConnected || !friendSection?.isConnected ||
                navigation.page !== 'gameprofile' || communityViewKey(navigation.pp654Game?.id || '') !== key)
                return;
            friendSection.innerHTML = friendActivitySection(rows.filter(row => socialState.following.has(row.uid) && socialState.followers.has(row.uid)));
        }).catch(error => console.warn('Friend game activity unavailable', error));
        const mine = gameReviewsFor(game, reviewLibrary.library, ids);
        if (scope) {
            const achievementUid = scope;
            const mutualFriends = new Set([...socialState.following].filter(uid => uid !== scope && socialState.followers.has(uid)));
            // Display-only corrections do not enter the pre-existing award evidence.
            const evidenceMine = gameReviewsFor(game, reviewLibrary.library, evidenceIds, false);
            for (const review of evidenceMine) {
                const personalScore = score(review);
                if (personalScore === null)
                    continue;
                const communitySignal = communityReviewAchievementSignal(scope, review.id, game.id, personalScore, evidencePosts, review.saved, true);
                if (communitySignal)
                    void recordAchievementActivity(communitySignal);
                for (const friendReview of evidencePosts) {
                    if (!friendReview.authorId || !mutualFriends.has(friendReview.authorId) || !Number.isFinite(friendReview.score))
                        continue;
                    const comparison = friendReviewComparisonSignal(scope, friendReview.authorId, game.id, review.id, personalScore, friendReview.score, true, Math.max(review.saved, friendReview.time), true);
                    if (comparison)
                        void recordAchievementActivity(comparison);
                }
                void pp652PermittedFriendReviewsForGame(game, evidenceIds).then(friendReviews => {
                    if (scope !== achievementUid || navigation.pp654Game?.id !== game.id)
                        return;
                    for (const friendReview of friendReviews) {
                        if (!friendReview.authorId || !mutualFriends.has(friendReview.authorId) || !Number.isFinite(friendReview.score))
                            continue;
                        const comparison = friendReviewComparisonSignal(scope, friendReview.authorId, game.id, review.id, personalScore, friendReview.score, true, Math.max(review.saved, friendReview.time), true);
                        if (comparison)
                            void recordAchievementActivity(comparison);
                    }
                }).catch(() => { });
            }
        }
        const rating = personalGameScore(mine);
        const personal = document.getElementById('pp656personalscore');
        const personalCard = document.querySelector('[data-654action="personal-score"]');
        if (personalCard)
            personalCard.disabled = !mine.length;
        const mineButton = document.querySelector('[data-654action="mine"]');
        if (mineButton)
            mineButton.textContent = 'View my reviews (' + mine.length + ')';
        if (personal) {
            personal.textContent = rating === null ? '–' : fmt(rating);
            personal.classList.toggle('pp654unreviewed', rating === null);
            personal.style.cssText = rating === null ? '' : scoreStyle(rating);
            const label = personalCard?.querySelector('.pp654notReviewed');
            if (label)
                label.textContent = rating === null ? 'Not reviewed' : '\u00a0';
        }
        if (metadataGame && metadataGame.id !== game.id) {
            const details = document.querySelector('[data-game-details]');
            if (details)
                paintGameMetadata(details, metadataGame.meta);
            const image = document.querySelector('.pp654hero img');
            const url = coverUrl(metadataGame.cover || metadataGame.meta?.image);
            if (image && url && !image.getAttribute('src')) {
                image.src = url;
                image.hidden = false;
            }
        }
        history = scoreHistory(all);
        const average = history.at(-1)?.average;
        if (historyButton)
            historyButton.disabled = false;
        if (scoreEl) {
            scoreEl.textContent = average === undefined ? '–' : fmt(average);
            scoreEl.classList.toggle('pp654unreviewed', average === undefined);
            scoreEl.style.cssText = average === undefined ? 'background:#9ca3af;color:#fff' : scoreStyle(average);
            const support = document.getElementById('pp656communitySupport');
            if (support)
                support.textContent = average === undefined ? 'No reviews yet' : '\u00a0';
        }
        visibleReviews = { key, posts: all, shown: { Friends: 20, Global: 20 } };
        paintCommunityReviews(all, key);
    }
    catch {
        if (!el.isConnected)
            return;
        if (scoreEl) {
            scoreEl.textContent = '–';
            scoreEl.classList.add('pp654unreviewed');
            scoreEl.style.cssText = '';
            const support = document.getElementById('pp656communitySupport');
            if (support)
                support.textContent = 'Unavailable';
        }
        replaceLoadingContent(el, '<p class="muted" role="alert">Unable to connect to community reviews.</p><button type="button" data-game-retry>Try again</button>');
    }
}
export function attachGameCommunityActions() {
    let friendGesture = null;
    let coverGesture = null;
    document.addEventListener('pointerdown', event => {
        const trigger = event.target.closest('.pp10viewerTrigger');
        coverGesture = trigger && event.isPrimary ? { pointerId: event.pointerId, x: event.clientX, y: event.clientY, trigger, moved: false } : null;
    }, true);
    document.addEventListener('pointermove', event => {
        if (!coverGesture || event.pointerId !== coverGesture.pointerId)
            return;
        if (Math.hypot(event.clientX - coverGesture.x, event.clientY - coverGesture.y) > 9)
            coverGesture.moved = true;
    }, true);
    document.addEventListener('pointerup', () => window.setTimeout(() => { coverGesture = null; }, 400), true);
    document.addEventListener('pointercancel', () => { coverGesture = null; }, true);
    document.addEventListener('pointerdown', event => {
        const rail = event.target.closest('.pp9friendRail');
        friendGesture = rail && event.isPrimary ? { pointerId: event.pointerId, x: event.clientX, y: event.clientY, rail, moved: false } : null;
    }, true);
    document.addEventListener('pointermove', event => {
        if (!friendGesture || event.pointerId !== friendGesture.pointerId)
            return;
        if (Math.hypot(event.clientX - friendGesture.x, event.clientY - friendGesture.y) > 10)
            friendGesture.moved = true;
    }, true);
    const clearFriendGesture = () => window.setTimeout(() => { friendGesture = null; }, 0);
    document.addEventListener('pointerup', clearFriendGesture, true);
    document.addEventListener('pointercancel', clearFriendGesture, true);
    document.addEventListener('click', event => {
        const target = event.target;
        const railButton = target.closest('.pp9friendButton');
        if (friendGesture?.moved && railButton && friendGesture.rail.contains(railButton)) {
            event.preventDefault();
            event.stopImmediatePropagation();
            friendGesture = null;
            return;
        }
        friendGesture = null;
        if (!railButton)
            return;
        event.preventDefault();
        event.stopImmediatePropagation();
        openFriendActivity(railButton);
    }, true);
    document.addEventListener('click', event => {
        if (!event.target.closest('[data-game-retry]'))
            return;
        const el = document.querySelector('#pp654community');
        if (!el)
            return;
        replaceLoadingContent(el, cartridgeLoading('Loading community reviews'));
        void pp654Community();
    });
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-platform-name]');
        if (!button)
            return;
        const name = esc(button.dataset.platformName);
        const dialog = v61dialog('<h3>' + name + '</h3><form method="dialog"><button>Close</button></form>');
        dialog.setAttribute('aria-label', button.dataset.platformName);
    });
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-652add],[data-652gameview]');
        if (!b)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (b.dataset['652add'])
            pp652Add(b.dataset['652add'], pp651SearchRun);
        else {
            const id = b.dataset['652gameview'] || '';
            const recommended = b.closest('.recommendation-rail');
            const game = recommended ? recommendationGame(id) : gameFor(id);
            if (game)
                pp654Open(recommended ? pp660Register(game) : game);
        }
    }, true);
    document.addEventListener('click', (e) => {
        if (!e.target.closest('[data-665history]'))
            return;
        e.stopImmediatePropagation();
        const rows = history;
        const xy = rows.map(({ average, time }) => [
            30 + (270 * (time - rows[0].time)) / Math.max(1, rows.at(-1).time - rows[0].time),
            120 - (average * 105) / 102,
        ]);
        let dlg = v61dialog('<h3>Community score history</h3>' +
            (!rows.length
                ? '<p>No review history available.</p>'
                : '<h2>' +
                    fmt(rows.at(-1)?.average) +
                    '</h2><svg viewBox="0 0 320 140" role="img" aria-label="Community score history">' +
                    [0, 50, 102]
                        .map((n) => '<text x="0" y="' +
                        (124 - (n * 105) / 102) +
                        '" fill="currentColor" font-size="10">' +
                        n +
                        '</text><path d="M30 ' +
                        (120 - (n * 105) / 102) +
                        'H300" stroke="currentColor" opacity=".15"/>')
                        .join('') +
                    '<polyline points="' +
                    xy.map((p) => p.join(',')).join(' ') +
                    '" fill="none" stroke="#3478bb" stroke-width="2"/>' +
                    xy.map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#3478bb"/>').join('') +
                    '</svg><div class="row"><small>' +
                    esc(pp644date(rows[0].time)) +
                    '</small><small>' +
                    esc(pp644date(rows.at(-1).time)) +
                    '</small></div><p class="muted">Cumulative average of all published review scores.</p>') +
            '<button data-close>Back</button>');
        dlg.querySelector('[data-close]').onclick = () => dlg.close();
        dlg.querySelector('svg')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350 });
    }, true);
    document.addEventListener('click', (e) => {
        const viewerButton = e.target.closest('[data-pp10open]');
        if (viewerButton) {
            const gesture = coverGesture;
            coverGesture = null;
            if (e.detail !== 0 && gesture?.trigger === viewerButton && gesture.moved) {
                e.preventDefault();
                e.stopImmediatePropagation();
                return;
            }
            e.preventDefault();
            e.stopImmediatePropagation();
            const cover = viewerButton.dataset.cover || viewerButton.querySelector('img')?.currentSrc || '';
            openGameBoxViewer(viewerButton.dataset.name || 'Game cover', cover);
            return;
        }
        const b = e.target.closest('[data-654action],[data-654tab],[data-654open],[data-reviewback]');
        if (!b)
            return;
        if (b.hasAttribute('data-reviewback')) {
            if (navigateBrowserBack())
                return;
            if (!navigation.pp654ReviewReturn)
                return;
            navigation.pp654ReviewReturn = false;
            e.stopImmediatePropagation();
            navigation.page = 'gameprofile';
            render();
            window.scrollTo(0, 0);
            pp643slide(true);
            return;
        }
        e.stopImmediatePropagation();
        if (b.dataset['654open']) {
            pp654Open(v6game(b.dataset['654open']));
            return;
        }
        if (b.dataset['654tab']) {
            const tab = b.dataset['654tab'] === 'Friends' ? 'Friends' : 'Global';
            selectCommunityTab(tab);
            return;
        }
        const action = b.dataset['654action'], game = navigation.pp654Game;
        if (!game)
            return;
        if (action === 'back') {
            if (navigateBrowserBack())
                return;
            navigation.page = navigation.pp654Origin;
            render();
            window.scrollTo(0, navigation.pp654Scroll);
            pp643slide(true);
            if (navigation.page === 'browse') {
                const t = document.querySelector('[data-651tab="Games"]');
                setTimeout(() => t?.click(), 0);
            }
            return;
        }
        if (action === 'personal-score') {
            const latest = gameReviewsFor(game, reviewLibrary.library, gameIds).sort((a, b) => b.saved - a.saved)[0];
            if (!latest)
                return;
            pushNextBrowserRoute();
            navigation.pp654ReviewReturn = true;
            navigation.selectedReview = latest.id;
            navigation.page = 'reviewdetail';
            render();
            window.scrollTo(0, 0);
            pp643slide();
            ringReveal();
            return;
        }
        if (!scope) {
            gate('Sign in to use this feature');
            return;
        }
        if (action === 'status') {
            pp64update(game.id);
            return;
        }
        if (action === 'backlog') {
            let a = pp654Backlog();
            if (a.includes(game.id))
                writePref('playprint.backlog.v1', a.filter((x) => x !== game.id));
            else
                pp656Add(game.id);
            render();
        }
        if (action === 'collection') {
            let dlg = v61dialog('<div class="pp654collectionHead"><h3>Add to Collection</h3><p>Choose a GameShelf collection</p></div>' +
                '<div class="pp654collectionList">' + (v6collections.map((c) => '<button class="pp654collectionOption" data-654col="' + esc(c.id) + '" ' +
                (c.games.includes(game.id) ? 'aria-pressed="true"' : 'aria-pressed="false"') + '>' +
                v623svg('folder') + '<span>' + esc(c.name) + '</span><span class="pp654collectionMark" aria-hidden="true">' +
                (c.games.includes(game.id) ? '✓' : '›') + '</span></button>').join('') || '<p class="pp654collectionEmpty">No collections yet. Create one to get started.</p>') +
                '</div><div class="pp654collectionActions"><button class="pp64primary" data-newcol>' +
                v623svg('plus') + '<span>Create Collection</span></button><button data-close>Cancel</button></div>');
            dlg.classList.add('pp654collectionDialog');
            dlg.onclick = (ev) => {
                let z = ev.target.closest('button');
                if (!z)
                    return;
                if (z.hasAttribute('data-close'))
                    dlg.close();
                if (z.hasAttribute('data-newcol')) {
                    dlg.close();
                    const create = v61dialog('<h3>New Collection</h3><p>Give your collection a name.</p>' +
                        '<input data-654collection-name maxlength="80" placeholder="Collection name">' +
                        '<div class="v626buttons"><button data-close>Cancel</button><button class="pp64primary" data-654collection-create disabled>Create Collection</button></div>');
                    create.classList.add('pp64dialog', 'v624tip');
                    const input = create.querySelector('[data-654collection-name]');
                    const submit = create.querySelector('[data-654collection-create]');
                    input.focus();
                    input.oninput = () => { input.setCustomValidity(''); submit.disabled = !input.value.trim(); };
                    input.onkeydown = (key) => { if (key.key === 'Enter' && !submit.disabled)
                        submit.click(); };
                    create.onclick = (click) => {
                        const target = click.target.closest('button');
                        if (!target)
                            return;
                        if (target.hasAttribute('data-close'))
                            create.close();
                        if (target.hasAttribute('data-654collection-create')) {
                            const name = input.value.trim();
                            if (!name || submit.disabled)
                                return;
                            if (v6collections.some((item) => item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
                                input.setCustomValidity('A collection with this name already exists.');
                                input.reportValidity();
                                return;
                            }
                            submit.disabled = true;
                            v6collections.push({ id: v6id(), name, games: [game.id] });
                            v6save();
                            create.close();
                            render();
                        }
                    };
                }
                if (z.dataset['654col']) {
                    let c = v6col(z.dataset['654col']);
                    if (c && !c.games.includes(game.id)) {
                        c.games.push(game.id);
                        v6save();
                    }
                    dlg.close();
                    render();
                }
            };
        }
        if (action === 'review') {
            if (reviewSession.d.name &&
                reviewSession.stage !== 'select' &&
                !confirm('Start a new review? Your unfinished review may be replaced.'))
                return;
            beginSharedReview(game);
        }
        if (action === 'mine') {
            let list = gameReviewsFor(game, reviewLibrary.library, gameIds)
                .sort((a, b) => b.saved - a.saved), x = list[0];
            if (list.length > 1) {
                let dlg = v61dialog('<h3>My reviews</h3>' +
                    list
                        .map((y) => '<button data-reviewid="' +
                        esc(y.id) +
                        '">' +
                        esc(fmt(score(y))) +
                        ' · ' +
                        esc(new Date(y.saved || Date.now()).toLocaleDateString()) +
                        '</button>')
                        .join('') +
                    '<button data-close>Back</button>');
                dlg.onclick = (e) => {
                    let b = e.target.closest('button');
                    if (!b)
                        return;
                    dlg.close();
                    if (b.dataset.reviewid) {
                        navigation.pp654ReviewReturn = true;
                        navigation.selectedReview = b.dataset.reviewid;
                        navigation.page = 'reviewdetail';
                        render();
                        window.scrollTo(0, 0);
                        ringReveal();
                    }
                };
                return;
            }
            if (!x) {
                alert('You have not reviewed this game yet.');
                return;
            }
            navigation.pp654ReviewReturn = true;
            navigation.selectedReview = x.id;
            navigation.page = 'reviewdetail';
            render();
            window.scrollTo(0, 0);
            pp643slide();
            ringReveal();
        }
    }, true);
}

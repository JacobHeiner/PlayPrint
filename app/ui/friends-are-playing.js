import { scope } from '../services/auth.js';
import { gameFor } from '../services/catalog.js';
import { loadProfileStatusPage } from '../services/currently-playing-cursor.js';
import { friendsArePlayingCandidates, FriendsArePlayingPages, rankFriendsPlaying } from '../services/friends-are-playing.js';
import { db, fs, initialFollowGraphFailed, isInitialFollowGraphSettled, loadPublicProfile, pp651Avatar, socialState } from '../services/profiles.js';
import { navigation } from '../state/navigation.js';
import { pp655Tab } from './activity.js';
import { pp654Open } from './discovery.js';
import { esc } from './dom.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { pp651Open } from './public-profile.js';
const mount = '[data-friends-playing-root]';
const loadingLimit = 12_000;
const loadingTimers = new WeakMap();
const loadingMarkup = `<section class="ppFriendsPlaying" aria-label="Friends Are Playing" aria-busy="true">
  <h3>Friends Are Playing</h3>
  <div class="ppFriendsPlayingRail ppFriendsPlayingSkeleton" aria-hidden="true">
    ${'<div class="ppFriendsPlayingGroup"><div class="pp64gameTile ppFriendsPlayingGame"><span class="pp64gameCover"><span class="ppFriendsPlayingPlaceholder"></span></span><span class="pp64gameCaption"><span class="ppFriendsPlayingPlaceholder ppFriendsPlayingSkeletonTitle">&nbsp;</span></span></div><div class="ppFriendsPlayingPlayers"><span class="ppFriendsPlayingPlayer"><span class="ppFriendsPlayingPlaceholder ppFriendsPlayingSkeletonAvatar"></span><span class="ppFriendsPlayingPlaceholder ppFriendsPlayingSkeletonName">&nbsp;</span></span></div></div>'.repeat(5)}
  </div>
</section>`;
export const failureNotice = '<div class="ppFriendsPlayingNotice"><span class="muted" role="status">Couldn’t check what friends are playing.</span> <button type="button" class="plain" data-playing-retry>Try again</button></div>';
const homeLimit = 8;
const homePackets = 3;
let cached;
export const cachedFriendsPlaying = () => cached;
const states = new WeakMap();
let railPosition;
let railViewer;
/** Observe only the initial paint; the ordinary page owns retrieval and retries. */
export function waitForInitialFriendsPlaying(signal) {
    return new Promise(resolve => {
        const host = document.querySelector(mount);
        if (!host || signal.aborted) {
            resolve();
            return;
        }
        if (host.querySelector('.ppFriendsPlayingSkeleton'))
            showLoading(host);
        const finish = () => {
            observer.disconnect();
            signal.removeEventListener('abort', finish);
            resolve();
        };
        const check = () => {
            if (!host.isConnected || host.dataset.initialPlayingReady === 'true' ||
                (isInitialFollowGraphSettled() && !socialState?.following.size))
                finish();
        };
        const observer = new MutationObserver(check);
        signal.addEventListener('abort', finish, { once: true });
        observer.observe(host, { attributes: true, attributeFilter: ['data-initial-playing-ready'] });
        check();
    });
}
function clearLoadingTimer(host) {
    const timer = loadingTimers.get(host);
    if (timer !== undefined)
        window.clearTimeout(timer);
    loadingTimers.delete(host);
}
function showLoading(host) {
    host.hidden = false;
    if (!host.querySelector('.ppFriendsPlayingSkeleton'))
        host.innerHTML = loadingMarkup;
    if (loadingTimers.has(host) || host.querySelector('.ppFriendsPlayingSkeletonTimedOut'))
        return;
    loadingTimers.set(host, window.setTimeout(() => {
        loadingTimers.delete(host);
        if (!host.isConnected || !host.querySelector('.ppFriendsPlayingSkeleton'))
            return;
        // Leave the reserved layout in place if a very slow read finishes later,
        // but stop presenting a perpetual loader. An empty/failed result can still settle.
        host.querySelector('.ppFriendsPlaying')?.removeAttribute('aria-busy');
        const rail = host.querySelector('.ppFriendsPlayingSkeleton');
        rail.classList.add('ppFriendsPlayingSkeletonTimedOut');
        rail.insertAdjacentHTML('beforebegin', '<p class="muted ppFriendsPlayingTimedOut" role="status">Still checking what friends are playing.</p>');
        host.dataset.initialPlayingReady = 'true';
    }, loadingLimit));
}
export function friendsArePlayingMount() {
    const pending = scope && pp655Tab === 'Friends' && !initialFollowGraphFailed() &&
        (!isInitialFollowGraphSettled() || !!socialState?.following.size) && navigator.onLine !== false;
    return pending ? `<div data-friends-playing-root>${loadingMarkup}</div>` : '<div data-friends-playing-root hidden></div>';
}
function friendGameName(gameId, fallback) {
    const exact = gameFor(gameId);
    return (exact?.id === gameId ? exact.name : fallback) || 'Untitled game';
}
const chevron = '<span aria-hidden="true">›</span>';
const heading = '<h3><button type="button" class="plain ppFriendsPageHeading" data-open-friends-playing>Friends Are Playing ' + chevron + '</button></h3>';
export function gameTile(game) {
    const title = friendGameName(game.gameId, game.name);
    return `<button type="button" class="pp64gameTile ppFriendsPlayingGame" data-playing-game="${esc(game.gameId)}" data-playing-name="${esc(title)}" aria-label="View ${esc(title)}">
    <span class="pp64gameCover" aria-hidden="true">${pp654Cover(game.gameId, title, true)}</span>
    <span class="pp64gameCaption" aria-hidden="true">${gameTitle(game.gameId, title)}</span>
  </button>`;
}
export function friendsArePlayingMarkup(games, hasMore = false) {
    if (!games.length)
        return '';
    return `<section class="ppFriendsPlaying" aria-label="Friends Are Playing">${heading}
    <div class="ppFriendsPlayingRail" data-carousel-rail role="region" tabindex="0" aria-label="Scroll through games friends are playing">
      ${games.map(game => `<div class="ppFriendsPlayingGroup">
        ${gameTile(game)}
        <div class="ppFriendsPlayingPlayers">
          ${game.players.slice(0, 3).map(({ uid, player, regularly }) => {
        const name = player.displayName || 'Player';
        const status = regularly ? ' · Playing Regularly' : '';
        return `<button type="button" class="ppFriendsPlayingPlayer" data-playing-friend="${esc(uid)}" aria-label="View ${esc(name)}'s profile${status}" title="${esc(name)}${status}">
              <span aria-hidden="true">${pp651Avatar(player)}</span></button>`;
    }).join('')}
          ${game.players.length > 3 ? `<span class="ppFriendsPlayingCount" aria-label="${game.players.length - 3} additional friends">+${game.players.length - 3}</span>` : ''}
        </div>
      </div>`).join('')}
      ${hasMore ? '<div class="ppContinueFriends" data-friends-continuation><button type="button" class="ppContinueHandle" data-open-friends-playing><strong>More friends activity</strong><small>← Pull to continue</small></button></div>' : ''}
    </div>
  </section>`;
}
export function openTile(event) {
    const button = event.target.closest('button[data-playing-friend],button[data-playing-game]');
    if (!button)
        return;
    const uid = button.dataset.playingFriend;
    if (uid && socialState?.following.has(uid)) {
        void pp651Open(uid);
        return;
    }
    const id = button.dataset.playingGame;
    if (!id)
        return;
    const exact = gameFor(id);
    pp654Open(exact?.id === id ? exact : { id, name: friendGameName(id, button.dataset.playingName) });
}
function wireRail(host, state, onScroll) {
    const rail = host.querySelector('.ppFriendsPlayingRail');
    if (rail) {
        rail.addEventListener('scroll', onScroll, { passive: true });
        if (rail.querySelector('[data-friends-continuation]'))
            void import('./friends-playing-continuation.js').then(module => {
                if (rail.isConnected)
                    module.wireFriendsContinuation(rail);
            }).catch(() => { });
    }
    host.onclick = event => {
        if (states.get(host) !== state || !host.isConnected)
            return;
        const target = event.target;
        if (target.closest('[data-open-friends-playing]')) {
            void import('./friends-playing-page.js').then(module => {
                if (host.isConnected)
                    module.openFriendsPlayingPage();
            });
            return;
        }
        openTile(event);
    };
}
/** A bounded round-robin scan fills the first viewport, then follows horizontal demand. */
export function paintFriendsArePlaying(publicFeed, preferredAuthors = [], refresh = false) {
    const host = document.querySelector(mount);
    if (!host)
        return;
    const viewer = scope;
    const viewingHome = () => scope === viewer && !!viewer && host.isConnected &&
        navigation.page === 'home' && pp655Tab === 'Friends';
    const canView = (uid, audience) => viewingHome() && uid !== viewer &&
        !!socialState?.following.has(uid) && (audience === 'public' || socialState.followers.has(uid));
    const followGraphReady = isInitialFollowGraphSettled() && socialState;
    const graphFailed = initialFollowGraphFailed();
    const offline = navigator.onLine === false;
    const followIds = followGraphReady ? [...socialState.following].filter(uid => canView(uid, 'public')) : [];
    const key = JSON.stringify([viewer, graphFailed, offline, [...followIds].sort().map(uid => [uid, canView(uid, 'friends')])]);
    const old = states.get(host);
    // A privacy or explicit refresh must revoke even a still-pending old scan.
    if (old?.key === key && !refresh)
        return;
    if (railViewer !== viewer || (viewingHome() && followGraphReady && !graphFailed && !offline && railPosition?.key !== key)) {
        railPosition = undefined;
    }
    railViewer = viewer;
    const showing = viewingHome();
    const loading = showing && !graphFailed && !offline && (!followGraphReady || !!followIds.length);
    delete host.dataset.initialPlayingReady;
    if (loading)
        showLoading(host);
    else {
        clearLoadingTimer(host);
        host.hidden = true;
        host.replaceChildren();
    }
    if (!showing || !publicFeed || !fs || !db || !followIds.length || offline || graphFailed) {
        states.delete(host);
        if (showing && (graphFailed || offline)) {
            host.hidden = false;
            host.innerHTML = failureNotice;
            // Snapshot permission/fatal errors end the SDK subscription. Reconnect
            // only if the viewer opts in, instead of looping or claiming no results.
            host.querySelector('[data-playing-retry]')?.addEventListener('click', () => {
                if (navigator.onLine)
                    location.reload();
            });
        }
        if (graphFailed || offline || (followGraphReady && !followIds.length))
            host.dataset.initialPlayingReady = 'true';
        return;
    }
    const mounted = () => states.get(host) === state && viewingHome();
    const eligible = (uid, audience) => scope === viewer &&
        !!socialState?.following.has(uid) && (audience === 'public' || socialState.followers.has(uid));
    const state = !refresh && !cached?.loading && cached?.key === key && Date.now() - cached.savedAt < 2 * 60_000 ? cached : {
        key, pages: new FriendsArePlayingPages(friendsArePlayingCandidates(followIds, preferredAuthors), {
            canView: eligible,
            readPage: (uid, allowed, previous, signal) => loadProfileStatusPage(fs, db, publicFeed, uid, allowed, previous, signal),
            readProfile: uid => loadPublicProfile(uid),
        }), loading: false, savedAt: Date.now(),
    };
    cached = state;
    const { pages } = state;
    states.set(host, state);
    let markupLast;
    const advance = async () => {
        if (!mounted() || state.loading)
            return;
        state.loading = true;
        try {
            if (!state.ready) {
                for (let packet = 0; mounted() && pages.more && packet < homePackets; packet++) {
                    await pages.next();
                    if (packet >= 1 && pages.visible().length > homeLimit)
                        break;
                }
                state.ready = mounted();
            }
        }
        finally {
            state.loading = false;
        }
        if (!mounted())
            return;
        const ranked = rankFriendsPlaying(pages.visible());
        const games = ranked.slice(0, homeLimit);
        // An empty result is only silent if the reads succeeded or were not authorized.
        const failure = pages.hasFailures
            ? failureNotice
            : '';
        const legacy = !failure && !games.length && !pages.more && pages.hasUnverifiedPlaying
            ? '<p class="muted ppFriendsPlayingNotice" role="status">Friends Are Playing will appear as friends update Play Activity.</p>'
            : '';
        clearLoadingTimer(host);
        const markup = (games.length ? friendsArePlayingMarkup(games, ranked.length > homeLimit) : pages.more ? `<section class="ppFriendsPlaying">${heading}<p class="muted">Open Friends Are Playing to check more friends.</p></section>` : "") + failure + legacy;
        if (markup !== markupLast) {
            const oldRail = host.querySelector('.ppFriendsPlayingRail');
            const scroll = railPosition?.key === key ? railPosition.left : oldRail?.scrollLeft || 0;
            const active = document.activeElement;
            const focused = active && oldRail?.contains(active);
            host.innerHTML = markup;
            markupLast = markup;
            host.hidden = !markup;
            const retry = host.querySelector('[data-playing-retry]');
            retry?.addEventListener('click', () => {
                if (!mounted() || state.loading)
                    return;
                retry.disabled = true;
                pages.retryFailed();
                state.ready = false;
                void advance().finally(() => { if (retry.isConnected)
                    retry.disabled = false; });
            });
            const rail = host.querySelector('.ppFriendsPlayingRail');
            if (!rail)
                wireRail(host, state, () => { });
            if (rail) {
                rail.scrollLeft = scroll;
                wireRail(host, state, () => {
                    if (!mounted())
                        return;
                    // A smaller first packet may temporarily clamp the restored offset.
                    // Keep the desired offset until later packets can reach it.
                    const available = Math.max(0, rail.scrollWidth - rail.clientWidth);
                    if (!pages.more || railPosition?.key !== key || Math.abs(railPosition.left) <= available + 1 ||
                        Math.abs(rail.scrollLeft) < available - 1)
                        railPosition = { key, left: rail.scrollLeft };
                });
                if (focused) {
                    const buttons = Array.from(rail.querySelectorAll('button'));
                    const replacement = buttons.find(button => active.dataset.playingGame
                        ? button.dataset.playingGame === active.dataset.playingGame
                        : active.dataset.playingFriend && button.dataset.playingFriend === active.dataset.playingFriend &&
                            button.closest('.ppFriendsPlayingGroup')?.querySelector('[data-playing-game]')?.dataset.playingGame ===
                                active.closest('.ppFriendsPlayingGroup')?.querySelector('[data-playing-game]')?.dataset.playingGame);
                    (replacement || rail).focus({ preventScroll: true });
                }
            }
        }
        host.dataset.initialPlayingReady = 'true';
    };
    void advance();
}

import { scope } from '../services/auth.js';
import { gameFor } from '../services/catalog.js';
import { loadProfileStatusPage } from '../services/currently-playing-cursor.js';
import { friendsArePlayingCandidates, FriendsArePlayingPages, shouldScanFriendsPlaying } from '../services/friends-are-playing.js';
import { db, fs, initialFollowGraphFailed, isInitialFollowGraphSettled, loadPublicProfile, pp651Avatar, socialState } from '../services/profiles.js';
import { navigation } from '../state/navigation.js';
import { pp655Tab } from './activity.js';
import { pp654Open } from './discovery.js';
import { esc } from './dom.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { pp64mark } from './profile.js';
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
const failureNotice = '<div class="ppFriendsPlayingNotice"><span class="muted" role="status">Couldn’t check what friends are playing.</span> <button type="button" class="plain" data-playing-retry>Try again</button></div>';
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
export function friendsArePlayingMarkup(games) {
    if (!games.length)
        return '';
    const rail = `<div class="ppFriendsPlayingRail" data-carousel-rail role="region" tabindex="0" aria-label="Scroll through games friends are playing">
    ${games.map(game => {
        const title = friendGameName(game.gameId, game.name);
        return `<div class="ppFriendsPlayingGroup">
        <button type="button" class="pp64gameTile ppFriendsPlayingGame" data-playing-game="${esc(game.gameId)}" aria-label="View ${esc(title)}">
          <span class="pp64gameCover" aria-hidden="true">${pp654Cover(game.gameId, title, true)}</span>
          <span class="pp64gameCaption" aria-hidden="true">${gameTitle(game.gameId, title)}</span>
        </button>
        <div class="ppFriendsPlayingPlayers">
          ${game.players.map(({ uid, player, regularly }) => {
            const name = player.displayName || 'Player';
            const status = regularly ? ' · Playing Regularly' : '';
            return `<button type="button" class="ppFriendsPlayingPlayer" data-playing-friend="${esc(uid)}" aria-label="View ${esc(name)}'s profile${status}" title="${esc(name)}${status}">
              <span aria-hidden="true">${pp651Avatar(player)}</span><span class="ppFriendsPlayingName">${esc(name)}</span>${regularly ? `<span class="ppFriendsRegularlyMark" aria-hidden="true">${pp64mark('Playing Regularly')}</span>` : ''}
            </button>`;
        }).join('')}
        </div>
      </div>`;
    }).join('')}
  </div>`;
    return `<section class="ppFriendsPlaying" aria-label="Friends Are Playing">
    <h3>Friends Are Playing</h3>
    ${rail}
  </section>`;
}
function wireRail(host, state, onScroll) {
    const rail = host.querySelector('.ppFriendsPlayingRail');
    if (!rail)
        return;
    rail.addEventListener('scroll', onScroll, { passive: true });
    rail.addEventListener('click', event => {
        const button = event.target.closest('button[data-playing-friend],button[data-playing-game]');
        if (!button)
            return;
        if (states.get(host) !== state || !host.isConnected)
            return;
        const games = state.pages.visible();
        const uid = button.dataset.playingFriend;
        if (uid) {
            if (games.some(game => game.players.some(player => player.uid === uid)))
                void pp651Open(uid);
            return;
        }
        const record = games.find(game => game.gameId === button.dataset.playingGame);
        if (!record)
            return;
        const exact = gameFor(record.gameId);
        pp654Open(exact?.id === record.gameId ? exact : {
            id: record.gameId, name: friendGameName(record.gameId, record.name),
        });
    });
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
    if (old?.timer !== undefined)
        window.clearTimeout(old.timer);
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
    const pages = new FriendsArePlayingPages(friendsArePlayingCandidates(followIds, preferredAuthors), {
        canView: (uid, audience) => mounted() && canView(uid, audience),
        readPage: (uid, allowed, previous, signal) => loadProfileStatusPage(fs, db, publicFeed, uid, allowed, previous, signal),
        readProfile: uid => loadPublicProfile(uid),
    });
    const state = { key, pages, loading: false };
    states.set(host, state);
    const schedule = () => {
        if (!mounted() || state.loading || state.timer !== undefined || !pages.more)
            return;
        const rail = host.querySelector('.ppFriendsPlayingRail:not(.ppFriendsPlayingSkeleton)');
        const hasActual = pages.visible().some(tile => !tile.regularly);
        if (!shouldScanFriendsPlaying(pages.more, hasActual && rail ? {
            viewport: rail.clientWidth, width: rail.scrollWidth, offset: Math.abs(rail.scrollLeft),
        } : null))
            return;
        // Yield between packets, especially when traversing friends without active games.
        state.timer = window.setTimeout(() => {
            state.timer = undefined;
            void advance();
        }, 100);
    };
    const advance = async () => {
        if (!mounted() || state.loading || !pages.more)
            return;
        state.loading = true;
        try {
            await pages.next();
        }
        finally {
            state.loading = false;
        }
        if (!mounted())
            return;
        const games = pages.visible();
        // An empty result is only silent if the reads succeeded or were not authorized.
        const failure = pages.hasFailures
            ? failureNotice
            : '';
        const legacy = !failure && !games.length && !pages.more && pages.hasUnverifiedPlaying
            ? '<p class="muted ppFriendsPlayingNotice" role="status">Friends Are Playing will appear as friends update Play Activity.</p>'
            : '';
        if (!games.length && pages.more) {
            // An empty batch is not a settled shelf. Reserve the same first rail until
            // all eligible friend pages are exhausted or a populated rail can replace it.
            showLoading(host);
            schedule();
            return;
        }
        clearLoadingTimer(host);
        const markup = friendsArePlayingMarkup(games) + failure + legacy;
        if (markup !== state.markup) {
            const oldRail = host.querySelector('.ppFriendsPlayingRail');
            const scroll = railPosition?.key === key ? railPosition.left : oldRail?.scrollLeft || 0;
            const active = document.activeElement;
            const focused = active && oldRail?.contains(active);
            host.innerHTML = markup;
            state.markup = markup;
            host.hidden = !markup;
            const retry = host.querySelector('[data-playing-retry]');
            retry?.addEventListener('click', () => {
                if (!mounted() || state.loading)
                    return;
                retry.disabled = true;
                pages.retryFailed();
                void advance().finally(() => { if (retry.isConnected)
                    retry.disabled = false; });
            });
            const rail = host.querySelector('.ppFriendsPlayingRail');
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
                    schedule();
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
        if (games.length || !pages.more)
            host.dataset.initialPlayingReady = 'true';
        schedule();
    };
    void advance();
}

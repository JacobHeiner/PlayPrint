import { scope } from '../services/auth.js';
import { pp651Avatar } from '../services/profiles.js';
import { navigation } from '../state/navigation.js';
import { esc } from './dom.js';
import { render, pushNextBrowserRoute, navigateBrowserBack } from './shell.js';
import { cachedFriendsPlaying, failureNotice, gameTile, openTile } from './friends-are-playing.js';
export function openFriendsPlayingPage(adopt) {
    if (!scope || !cachedFriendsPlaying())
        return;
    pushNextBrowserRoute();
    navigation.page = 'friendsplaying';
    navigation.routeKey = 'friendsplaying';
    if (adopt)
        adopted = adopt;
    render();
    window.scrollTo(0, 0);
}
let adopted;
export function mountFriendsPlayingRoute(host) {
    if (adopted) {
        host.append(adopted);
        adopted = undefined;
    }
    else
        mountFriendsPlayingDestination(host);
}
/** Mount the same component in the normal route or in the pull preview.
 * Its detached DOM has no subscriptions; the Home/login-scoped page cache is shared. */
export function mountFriendsPlayingDestination(host) {
    const destination = document.createElement('section');
    destination.className = 'profileview ppFriendsPlaying ppFriendsPlayingPage';
    const state = cachedFriendsPlaying();
    const viewer = scope;
    const current = () => destination.isConnected && viewer === scope && state === cachedFriendsPlaying();
    function paint() {
        if (!current())
            return;
        const groups = state?.pages.visibleGroups() || [];
        destination.innerHTML = `<div class="sectionhead"><button type="button" class="plain" data-playing-back aria-label="Back to Home">‹</button><h2>Friends Are Playing</h2></div>
    ${groups.map(group => `<section class="ppFriendsPlayingRow"><h3><button type="button" class="plain ppFriendsPlayingFriend" data-playing-friend="${esc(group.uid)}">${pp651Avatar(group.player)}<span>${esc(group.player.displayName || 'Player')}</span></button></h3>
      <div class="ppFriendsPlayingRail" data-carousel-rail data-friend-rail="${esc(group.uid)}" role="region" tabindex="0" aria-label="Games ${esc(group.player.displayName || 'this friend')} is playing">${group.games.map(game => `<div class="ppFriendsPlayingGroup">${gameTile(game)}</div>`).join('')}</div></section>`).join('')}
    ${!groups.length ? '<p class="muted">No active games to show yet.</p>' : ''}
    ${state?.pages.hasFailures ? failureNotice : ''}
    ${state?.pages.more ? '<button type="button" class="plain" data-playing-more>Load more friends and games</button>' : ''}`;
    }
    let busy = false;
    destination.addEventListener('click', async (event) => {
        if (!current() || navigation.page !== 'friendsplaying')
            return;
        const target = event.target;
        if (target.closest('[data-playing-back]')) {
            navigateBrowserBack();
            return;
        }
        const more = target.closest('[data-playing-more],[data-playing-retry]');
        if (!more || !state) {
            openTile(event);
            return;
        }
        if (busy)
            return;
        busy = true;
        more.disabled = true;
        const offsets = new Map(Array.from(destination.querySelectorAll('[data-friend-rail]'), rail => [rail.dataset.friendRail, rail.scrollLeft]));
        try {
            if (more.hasAttribute('data-playing-retry'))
                state.pages.retryFailed();
            await state.pages.next();
            paint();
            destination.querySelectorAll('[data-friend-rail]').forEach(rail => rail.scrollLeft = offsets.get(rail.dataset.friendRail) || 0);
        }
        finally {
            busy = false;
            more.disabled = false;
        }
    });
    host.append(destination);
    paint();
    return destination;
}

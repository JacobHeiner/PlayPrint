import type { CollectionReference } from '../services/firebase-types.js';
import { scope } from '../services/auth.js';
import { gameFor } from '../services/catalog.js';
import { loadProfileStatusPage } from '../services/currently-playing-cursor.js';
import { friendsArePlayingCandidates, FriendsArePlayingPages, type FriendsPlayingByGame } from '../services/friends-are-playing.js';
import { db, fs, isInitialFollowGraphSettled, loadPublicProfile, pp651Avatar, socialState } from '../services/profiles.js';
import { navigation } from '../state/navigation.js';
import { pp655Tab } from './activity.js';
import { pp654Open } from './discovery.js';
import { esc } from './dom.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { pp651Open } from './public-profile.js';

const mount = '[data-friends-playing-root]';
type RailState = { key: string; pages: FriendsArePlayingPages; loading: boolean };
const states = new WeakMap<HTMLElement, RailState>();

export function friendsArePlayingMount() {
  return '<div data-friends-playing-root hidden></div>';
}

function friendGameName(gameId: string, fallback?: string) {
  const exact = gameFor(gameId);
  return (exact?.id === gameId ? exact.name : fallback) || 'Untitled game';
}

export function friendsArePlayingMarkup(games: readonly FriendsPlayingByGame[], more = false) {
  if (!games.length && !more) return '';
  const rail = games.length ? `<div class="ppFriendsPlayingRail" role="region" tabindex="0" aria-label="Scroll through games friends are playing">
    ${games.map(game => {
      const title = friendGameName(game.gameId, game.name);
      return `<div class="ppFriendsPlayingGroup">
        <button type="button" class="pp64gameTile ppFriendsPlayingGame" data-playing-game="${esc(game.gameId)}" aria-label="View ${esc(title)}">
          <span class="pp64gameCover" aria-hidden="true">${pp654Cover(game.gameId, title, true)}</span>
          <span class="pp64gameCaption" aria-hidden="true">${gameTitle(game.gameId, title)}</span>
        </button>
        <div class="ppFriendsPlayingPlayers">
          ${game.players.map(({ uid, player }) => {
            const name = player.displayName || 'Player';
            return `<button type="button" class="ppFriendsPlayingPlayer" data-playing-friend="${esc(uid)}" aria-label="View ${esc(name)}'s profile" title="${esc(name)}">
              <span aria-hidden="true">${pp651Avatar(player)}</span><span class="ppFriendsPlayingName">${esc(name)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    }).join('')}
  </div>` : '';
  return `<section class="ppFriendsPlaying" aria-label="Friends Are Playing">
    <div class="ppFriendsPlayingHeading"><h3>Friends Are Playing</h3>${more
      ? '<button type="button" class="plain ppFriendsPlayingMore" data-playing-more>Show more</button>' : ''}</div>
    ${rail}
  </section>`;
}

function wireRail(host: HTMLElement, state: RailState) {
  const rail = host.querySelector<HTMLElement>('.ppFriendsPlayingRail');
  if (!rail) return;
  let down: { id: number; x: number; y: number; scroll: number } | undefined;
  let dragged = false;
  rail.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return;
    dragged = false;
    down = { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: rail.scrollLeft };
  });
  rail.addEventListener('pointermove', event => {
    if (event.pointerId === down?.id && (Math.abs(event.clientX - down.x) > 8 || Math.abs(event.clientY - down.y) > 8)) dragged = true;
  });
  rail.addEventListener('pointercancel', event => {
    if (event.pointerId === down?.id) dragged = true;
  });
  rail.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-playing-friend],button[data-playing-game]');
    if (!button) return;
    // Native scrolling stays native; guard against synthesized taps at the end of a drag.
    if (event.detail > 0 && (dragged || (down && Math.abs(rail.scrollLeft - down.scroll) > 8))) {
      event.preventDefault();
      return;
    }
    if (states.get(host) !== state || !host.isConnected) return;
    const games = state.pages.visible();
    const uid = button.dataset.playingFriend;
    if (uid) {
      if (games.some(game => game.players.some(player => player.uid === uid))) void pp651Open(uid);
      return;
    }
    const record = games.find(game => game.gameId === button.dataset.playingGame);
    if (!record) return;
    const exact = gameFor(record.gameId);
    pp654Open(exact?.id === record.gameId ? exact : {
      id: record.gameId, name: friendGameName(record.gameId, record.name),
    });
  });
}

/** No automatic history scan or polling. The Friends view owns its verified page cursors. */
export function paintFriendsArePlaying(publicFeed: CollectionReference | undefined, preferredAuthors: readonly string[] = [], refresh = false) {
  const host = document.querySelector<HTMLElement>(mount);
  if (!host) return;
  const viewer = scope;
  const viewingHome = () => scope === viewer && !!viewer && host.isConnected &&
    navigation.page === 'home' && pp655Tab === 'Friends';
  const canView = (uid: string, audience: 'public' | 'friends') => viewingHome() && uid !== viewer &&
    !!socialState?.following.has(uid) && (audience === 'public' || socialState.followers.has(uid));
  const followGraphReady = isInitialFollowGraphSettled() && socialState;
  const followIds = followGraphReady ? [...socialState.following].filter(uid => canView(uid, 'public')) : [];
  const key = JSON.stringify([viewer, [...followIds].sort().map(uid => [uid, canView(uid, 'friends')])]);
  const old = states.get(host);
  if (old?.key === key && (!refresh || old.loading)) return;
  host.hidden = true;
  host.replaceChildren();
  if (!viewingHome() || !publicFeed || !fs || !db || !followIds.length) {
    states.delete(host);
    return;
  }
  const pages = new FriendsArePlayingPages(friendsArePlayingCandidates(followIds, preferredAuthors), {
    canView,
    readPage: (uid, allowed, previous) => loadProfileStatusPage(fs, db, publicFeed, uid, allowed, previous),
    readProfile: uid => loadPublicProfile(uid),
  });
  const state: RailState = { key, pages, loading: false };
  states.set(host, state);
  const advance = async () => {
    if (!viewingHome() || states.get(host) !== state || state.loading || !pages.more) return;
    const more = host.querySelector<HTMLButtonElement>('[data-playing-more]');
    if (more) {
      more.setAttribute('aria-busy', 'true');
      more.textContent = 'Loading…';
    }
    state.loading = true;
    try { await pages.next(); }
    finally { state.loading = false; }
    if (states.get(host) !== state || !viewingHome()) return;
    const scroll = host.querySelector<HTMLElement>('.ppFriendsPlayingRail')?.scrollLeft || 0;
    const hadFocus = !!more && document.activeElement === more;
    host.innerHTML = friendsArePlayingMarkup(pages.visible(), pages.more);
    host.hidden = !host.hasChildNodes();
    const rail = host.querySelector<HTMLElement>('.ppFriendsPlayingRail');
    if (rail) rail.scrollLeft = scroll;
    wireRail(host, state);
    const next = host.querySelector<HTMLButtonElement>('[data-playing-more]');
    next?.addEventListener('click', () => { void advance(); });
    if (hadFocus) (next || rail || document.querySelector<HTMLElement>('.pp642feedtabs .chosen'))?.focus({ preventScroll: true });
  };
  void advance();
}

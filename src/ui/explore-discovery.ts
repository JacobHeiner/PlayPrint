import type { ActivityEvent, Game } from '../domain/models.js';
import { exactDiscoveryRecommendations, type RankedDiscoveryGame } from '../domain/explore-discovery.js';
import { coverUrl } from '../domain/game-metadata.js';
import { favoriteId } from '../domain/favorites.js';
import { friendGameStatus } from '../domain/friend-game-activity.js';
import { score } from '../domain/scoring.js';
import { deletedStatusKey, eventsKey, savedActivityStatusId } from '../services/activity-sync.js';
import { readPref, savedFavorites } from '../services/preferences.js';
import { reviewLibrary } from '../state/review-library.js';
import { scope } from '../services/auth.js';
import { catalog, gameFor, gameKey } from '../services/catalog.js';
import { loadExploreDiscovery } from '../services/explore-discovery.js';
import type { CollectionReference } from '../services/firebase-types.js';
import { isInitialFollowGraphSettled, socialState, fs } from '../services/profiles.js';
import { recommendationGame, searchableRecommendations } from '../services/recommendation-catalog.js';
import { session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { pp654Open } from './discovery.js';
import { esc } from './dom.js';
import { gameTitle, pp666Image } from './game-artwork.js';
import { pp653Credit } from './game-search.js';

const selector = '[data-explore-discovery-root]';
const timeout = 12000;
const refreshAfter = 30000;
const cacheWindow = 60000;
const unavailableWindow = 3000;
const maximumOutstanding = 2;
type Card = { game: Game; reason?: string };
type Rails = {
  community: RankedDiscoveryGame[];
  friends: RankedDiscoveryGame[];
  unavailable: boolean;
  friendsUnavailable?: boolean;
};
type DiscoveryKey = { signature: string; feed?: CollectionReference };
type MountedDiscovery = DiscoveryKey & { revision: number; timeoutId?: ReturnType<typeof setTimeout> };
type CachedDiscovery = DiscoveryKey & { data: Rails; expires: number; refreshAt: number };
type PendingDiscovery = DiscoveryKey & { cancel: () => void; result: Promise<Rails | undefined> };

const mounted = new WeakMap<HTMLElement, MountedDiscovery>();
const unavailable = (): Rails => ({ community: [], friends: [], unavailable: true, friendsUnavailable: true });
const sameContext = (a: DiscoveryKey | undefined, b: DiscoveryKey) =>
  a?.signature === b.signature && a.feed === b.feed;
let revision = 0;
let visibilityStreamLive = false;
let latestMount: MountedDiscovery | undefined;
let cache: CachedDiscovery | undefined;
let pending: PendingDiscovery | undefined;
// Firestore server reads cannot be aborted. Retain their slots until the SDK
// settles even if our visible deadline expires, rather than piling up retries.
const outstanding = new Set<Promise<Rails>>();

function viewerSignature() {
  const viewer = scope || undefined;
  const signedIn = !!viewer && viewer === session.uid && !session.guest;
  const graph = signedIn && isInitialFollowGraphSettled() && socialState
    ? [[...socialState.following].sort(), [...socialState.followers].sort()] : null;
  return JSON.stringify([viewer || null, session.uid, session.guest, graph]);
}

function discoveryAccountReady() {
  return scope ? scope === session.uid && !session.guest && isInitialFollowGraphSettled() :
    !session.uid || session.guest;
}

/** Drop privacy-sensitive ranked results and revoke any obsolete server work. */
export function invalidateExploreDiscovery() {
  revision++;
  cache = undefined;
  pending?.cancel();
  pending = undefined;
  if (latestMount?.timeoutId !== undefined) clearTimeout(latestMount.timeoutId);
  latestMount = undefined;
  if (navigation.page === 'browse') {
    const host = document.querySelector<HTMLElement>(selector);
    if (host) host.innerHTML = '';
  }
}

/** Reuse ranks only while an authoritative visibility invalidation stream is live. */
export function setExploreVisibilityLive(live: boolean) {
  if (!live && (visibilityStreamLive || cache || pending || latestMount)) invalidateExploreDiscovery();
  visibilityStreamLive = live;
}

function requestDiscovery(key: DiscoveryKey, viewer?: string) {
  const activeFeed = key.feed;
  if (!activeFeed || !fs) return Promise.resolve(undefined);
  const previous = pending;
  if (previous && sameContext(previous, key)) return previous.result;
  previous?.cancel();
  if (outstanding.size >= maximumOutstanding) return Promise.resolve(unavailable());

  const captured = revision;
  const ready = viewer && isInitialFollowGraphSettled() && socialState;
  const friends = ready ? [...socialState.following] : [];
  let valid = true;
  let complete: (data?: Rails) => void = () => {};
  const active = () => valid && revision === captured && viewerSignature() === key.signature;
  const result = new Promise<Rails | undefined>(resolve => { complete = resolve; });
  const store = (data: Rails) => {
    if (!active() || (!visibilityStreamLive && (data.community.length || data.friends.length))) return;
    const now = Date.now();
    const failed = data.unavailable || data.friendsUnavailable;
    cache = { ...key, data, expires: now + (failed ? unavailableWindow : cacheWindow),
      refreshAt: now + (failed ? unavailableWindow : refreshAfter) };
  };
  const settle = (data?: Rails) => {
    if (!valid) return;
    if (data) store(data);
    valid = false;
    clearTimeout(timer);
    if (pending === lease) pending = undefined;
    complete(data);
  };
  const timer = setTimeout(() => settle(active() ? unavailable() : undefined), timeout);
  const lease: PendingDiscovery = { ...key, result, cancel: () => settle() };
  pending = lease;
  const work = loadExploreDiscovery(fs, activeFeed, {
    active, viewer, friends,
    relation: uid => active() && ready && socialState.following.has(uid)
      ? socialState.followers.has(uid) ? 'mutual' : 'followed' : null,
  });
  outstanding.add(work);
  void work.then(data => {
    outstanding.delete(work);
    settle(active() ? data : undefined);
  }, () => {
    outstanding.delete(work);
    settle(active() ? unavailable() : undefined);
  });
  return result;
}

export function exploreDiscoveryMount() {
  return '<div data-explore-discovery-root></div>';
}

function exactGame(id: string, name: string): Game {
  const exact = recommendationGame(id);
  return exact?.id === id ? exact : { id, name };
}

function editionLabel(game: Game) {
  const kind = game.meta?.label;
  const specific = kind && /remake|remaster|enhanced|definitive|expanded|port/i.test(kind) ? kind : '';
  const year = typeof game.meta?.released === 'string' ? /^\d{4}/.exec(game.meta.released)?.[0] : '';
  return [specific, year].filter(Boolean).join(' · ');
}

function rail(heading: string, cards: Card[], empty: string, accessibleHeading = heading) {
  return `<section class="ppExploreDiscoveryShelf" aria-label="${esc(accessibleHeading)}">
    <h3>${esc(heading)}</h3>
    ${cards.length ? `<div class="pp662rail ppExploreDiscoveryRail" role="region" aria-label="${esc(heading)} game covers" tabindex="0">${cards.map(({ game, reason }) => {
      const cover = coverUrl(game.meta?.image) || coverUrl(game.cover);
      const edition = editionLabel(game);
      const summary = [game.name, edition, reason].filter(Boolean).join('. ');
      return `<button type="button" data-explore-discovery-game="${esc(game.id)}" aria-label="View ${esc(summary)}">
        <span class="pp654cover" data-defer-artwork aria-hidden="true"><span class="ppExploreCoverFallback">
          <span>${esc(game.name)}</span><small>Cover unavailable</small></span>
          ${pp666Image(game.id, game.name, cover)}</span>
        <span class="ppExploreDiscoveryTitle" aria-hidden="true">${gameTitle(game.id, game.name)}</span>
        ${edition ? `<small class="muted ppExploreDiscoveryEdition" aria-hidden="true">${esc(edition)}</small>` : ''}
      </button>`;
    }).join('')}</div>` : `<p class="muted ppExploreDiscoveryEmpty">${esc(empty)}</p>`}
  </section>`;
}

function exploreRecommendations(popular: readonly RankedDiscoveryGame[], personalized: boolean) {
  const pool = new Map<string, Game>();
  for (const game of [...searchableRecommendations, ...(catalog || [])]) {
    const merged = catalog && recommendationGame(game.id);
    pool.set(game.id, merged?.id === game.id ? merged : game);
  }
  for (const { id, name } of popular) if (!pool.has(id)) pool.set(id, { id, name });
  const favorites = new Set(personalized ? savedFavorites().map(favoriteId) : []);
  const reviews = personalized ? reviewLibrary.library.map(review => ({
    id: gameKey(review), score: score(review),
  })) : [];
  const completed = new Set<string>();
  if (personalized) {
    const tombstones = readPref<unknown>(deletedStatusKey, []);
    const deleted = new Set(Array.isArray(tombstones) ? tombstones : []);
    const rows = readPref<ActivityEvent[]>(eventsKey, []);
    if (Array.isArray(rows)) for (const event of rows) {
      if (!event || typeof event.name !== 'string' || deleted.has(savedActivityStatusId(event, gameKey))) continue;
      if (friendGameStatus({ ...event, type: 'status' }) === 'Completed') completed.add(gameKey(event));
    }
  }
  return exactDiscoveryRecommendations([...pool.values()], favorites, reviews, completed, popular);
}

function renderRails(host: HTMLElement, data: Rails, personalized: boolean, loading: boolean, guard: () => boolean) {
  const suggested = exploreRecommendations(data.community, personalized);
  const toCards = (rows: RankedDiscoveryGame[]) => rows.map(({ id, name }) => ({ game: exactGame(id, name) }));
  const community = toCards(data.community);
  const friends = toCards(data.friends);
  const games = new Map([...community, ...friends, ...suggested.items]
    .map(({ game }) => [game.id, game]));
  const friendEmpty = personalized ? 'Not enough recent friend activity.' : 'Sign in to see what friends are playing.';
  host.innerHTML = rail('Popular on PlayPrint', community,
    loading ? 'Checking recent activity…' : data.unavailable ? 'Community activity unavailable.' :
    'Not enough recent public activity.') +
    rail('Popular with Friends', friends, loading && personalized ? 'Checking recent activity…' :
      personalized && data.friendsUnavailable ? 'Friend activity unavailable.' : friendEmpty) +
    rail(suggested.personalized ? 'Games You Might Like' : 'Games to Discover',
      suggested.items, 'No games to suggest yet.',
      suggested.personalized ? 'Games You Might Like' : 'Games to Discover, general picks') +
    (games.size ? pp653Credit() : '');

  for (const list of host.querySelectorAll<HTMLElement>('.ppExploreDiscoveryRail')) {
    let start: { x: number; y: number; scrollLeft: number; id: number } | undefined;
    let dragged = false;
    list.addEventListener('pointerdown', e => {
      if (!e.isPrimary) return;
      dragged = false;
      start = { x: e.clientX, y: e.clientY, scrollLeft: list.scrollLeft, id: e.pointerId };
    });
    list.addEventListener('pointermove', e => {
      if (start && e.pointerId === start.id && (Math.abs(e.clientX - start.x) > 8 || Math.abs(e.clientY - start.y) > 8)) dragged = true;
    });
    list.addEventListener('pointercancel', e => { if (e.pointerId === start?.id) dragged = true; });
    list.addEventListener('click', e => {
      const button = (e.target as Element).closest<HTMLButtonElement>('[data-explore-discovery-game]');
      if (!button || !guard() ||
          (e.detail > 0 && (dragged || (start && Math.abs(list.scrollLeft - start.scrollLeft) > 8)))) return;
      const game = games.get(button.dataset.exploreDiscoveryGame || '');
      if (!game) return;
      const exact = gameFor(game.id);
      pp654Open(exact?.id === game.id ? exact : game);
    });
  }
}

function ensureDiscoveryContext(key: DiscoveryKey) {
  if ((cache && !sameContext(cache, key)) || (pending && !sameContext(pending, key))) {
    // A different viewer, follow graph or Firestore provider must not inherit
    // previously authorized ranks or complete an earlier request.
    invalidateExploreDiscovery();
  }
}

/** Optional boot warm-up. It shares the exact same bounded, account-scoped job as the visible rail. */
export async function prepareExploreDiscovery(feed?: CollectionReference, refresh = false): Promise<void> {
  if (refresh) invalidateExploreDiscovery();
  const key: DiscoveryKey = { signature: viewerSignature(), feed };
  ensureDiscoveryContext(key);
  const signedIn = !!scope && scope === session.uid && !session.guest;
  if (!feed || !fs || !discoveryAccountReady() || globalThis.navigator?.onLine === false) return;
  if (cache && sameContext(cache, key) && cache.refreshAt > Date.now()) return;
  await requestDiscovery(key, signedIn ? scope! : undefined);
}

/** Bind the current mount to the account-scoped cache/in-flight sample. */
export function paintExploreDiscovery(feed?: CollectionReference, refresh = false) {
  if (refresh) invalidateExploreDiscovery();
  const host = document.querySelector<HTMLElement>(selector);
  if (!host || navigation.page !== 'browse') return;
  const key: DiscoveryKey = { signature: viewerSignature(), feed };
  const viewer = scope || undefined;
  const signedIn = !!viewer && viewer === session.uid && !session.guest;
  ensureDiscoveryContext(key);
  const previous = mounted.get(host);
  if (previous?.revision === revision && sameContext(previous, key)) return;
  if (latestMount?.timeoutId !== undefined) clearTimeout(latestMount.timeoutId);
  const state: MountedDiscovery = { ...key, revision };
  latestMount = state;
  mounted.set(host, state);
  const bound = () => host.isConnected && navigation.page === 'browse' && mounted.get(host) === state;
  const guard = () => bound() && state.revision === revision && viewerSignature() === key.signature;
  const retained = cache && sameContext(cache, key) && cache.expires > Date.now() ? cache : undefined;
  if (retained) {
    renderRails(host, retained.data, signedIn, false, guard);
    if (retained.refreshAt > Date.now()) return;
  } else {
    cache = undefined;
    renderRails(host, { community: [], friends: [], unavailable: false }, signedIn, true, guard);
  }
  if (globalThis.navigator?.onLine === false) {
    renderRails(host, unavailable(), signedIn, false, guard);
    return;
  }
  if (!feed || !fs || !discoveryAccountReady()) {
    state.timeoutId = setTimeout(() => {
      if (!bound()) return;
      if (!guard()) { paintExploreDiscovery(feed); return; }
      renderRails(host, unavailable(), signedIn, false, guard);
    }, timeout);
    return;
  }
  if (retained) state.timeoutId = setTimeout(() => {
    if (guard() && cache === retained) {
      renderRails(host, { community: [], friends: [], unavailable: false }, signedIn, true, guard);
    }
  }, Math.max(0, retained.expires - Date.now()));
  void requestDiscovery(key, signedIn ? viewer : undefined).then(data => {
    if (state.timeoutId !== undefined) clearTimeout(state.timeoutId);
    if (!bound()) return;
    if (!guard()) { paintExploreDiscovery(feed); return; }
    renderRails(host, data ?? unavailable(), signedIn, false, guard);
  });
}

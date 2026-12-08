import type { ActivityEvent, Game } from '../domain/models.js';
import { exactDiscoveryRecommendations, type RankedDiscoveryGame } from '../domain/explore-discovery.js';
import { coverUrl } from '../domain/game-metadata.js';
import { favoriteId } from '../domain/favorites.js';
import { friendGameStatus } from '../domain/friend-game-activity.js';
import { score } from '../domain/scoring.js';
import { deletedStatusKey, eventsKey, savedActivityStatusId } from '../services/activity-sync.js';
import { readPref, savedFavorites } from '../services/preferences.js';
import { backlogKey } from '../services/profile-sections.js';
import { reviewLibrary } from '../state/review-library.js';
import { scope } from '../services/auth.js';
import { catalog, catalogCanonicalId, gameKey, onGameMetadata } from '../services/catalog.js';
import { loadExploreDiscovery } from '../services/explore-discovery.js';
import type { CollectionReference } from '../services/firebase-types.js';
import { isInitialFollowGraphSettled, socialState, fs } from '../services/profiles.js';
import { recommendationGame, searchableRecommendations } from '../services/recommendation-catalog.js';
import { session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { createRecommendationCache, recommendationSignature } from '../state/recommendation-cache.js';
import { pp654Open } from './discovery.js';
import { esc } from './dom.js';
import { gameTitle, pp666Image } from './game-artwork.js';
import { exploreButtons } from './explore.js';

const selector = '[data-explore-discovery-root]';
const recommendationCache = createRecommendationCache(() => globalThis.localStorage);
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
  rankVerifiedIdentities?: () => Pick<Rails, 'community' | 'friends'>;
};
type DiscoveryKey = { signature: string; feed?: CollectionReference };
type MountedDiscovery = DiscoveryKey & { revision: number; timeoutId?: ReturnType<typeof setTimeout> };
type CachedDiscovery = DiscoveryKey & { data: Rails; expires: number; refreshAt: number };
type PendingDiscovery = DiscoveryKey & { cancel: () => void; result: Promise<Rails | undefined> };

const displayed = new WeakMap<HTMLElement, { data: Rails; personalized: boolean; loading: boolean; guard: () => boolean }>();
let identityRefreshQueued = false;
const mounted = new WeakMap<HTMLElement, MountedDiscovery>();
const pendingRails = (): Rails => ({ community: [], friends: [], unavailable: false });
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
    if (host) host.innerHTML = initialRailMarkup();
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

function signedInViewer() {
  return !!scope && scope === session.uid && !session.guest;
}

function expectingFriendActivity() {
  // The account's shelf should keep its size while its auth scope is connecting.
  return !session.guest && !!(scope || session.uid);
}

function initialRailMarkup() {
  return discoveryRailContent(pendingRails(), signedInViewer(), true).markup;
}

export function exploreDiscoveryMount() {
  return '<div data-explore-discovery-root>' + initialRailMarkup() + '</div>';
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

function cardSummary(game: Game, reason?: string) {
  return [game.name, editionLabel(game), reason].filter(Boolean).join('. ');
}

function loadingRail(heading: string) {
  return `<div class="ppExploreDiscoveryLoadingStatus" role="status">Checking recent activity for ${esc(heading)}…</div>
    <div class="pp662rail ppExploreDiscoveryRail ppExploreDiscoveryLoading" aria-hidden="true">${Array.from({ length: 5 }, () =>
      '<span class="ppExploreDiscoveryTile"><span class="pp654cover ppExploreDiscoveryPlaceholder"></span><span class="ppExploreDiscoveryTitle"></span><small class="muted ppExploreDiscoveryEdition"></small></span>').join('')}</div>`;
}

function rail(heading: string, cards: Card[], empty: string, accessibleHeading = heading, loading = false) {
  return `<section class="ppExploreDiscoveryShelf" aria-label="${esc(accessibleHeading)}">
    <h3>${esc(heading)}</h3>
    ${loading && !cards.length ? loadingRail(heading) : cards.length ? `<div class="pp662rail ppExploreDiscoveryRail" role="region" aria-label="${esc(heading)} game covers" tabindex="0">${cards.map(({ game, reason }) => {
      const cover = coverUrl(game.meta?.image) || coverUrl(game.cover);
      const edition = editionLabel(game);
      const summary = cardSummary(game, reason);
      return `<button type="button" class="ppExploreDiscoveryTile" data-explore-discovery-game="${esc(game.id)}"${reason ? ` data-explore-discovery-reason="${esc(reason)}"` : ''} aria-label="View ${esc(summary)}">
        <span class="pp654cover" data-defer-artwork aria-hidden="true"><span class="ppExploreCoverFallback">
          <span>${esc(game.name)}</span><small>Cover unavailable</small></span>
          ${pp666Image(game.id, game.name, cover)}</span>
        <span class="ppExploreDiscoveryTitle" aria-hidden="true">${gameTitle(game.id, game.name)}</span>
        <small class="muted ppExploreDiscoveryEdition" aria-hidden="true">${esc(edition)}</small>
      </button>`;
    }).join('')}</div>` : `<p class="muted ppExploreDiscoveryEmpty">${esc(empty)}</p>`}
  </section>`;
}

// Metadata is filled lazily by the existing artwork queue. Update labels in
// place so a cold-load year does not remain missing until the next visit.
onGameMetadata(game => {
  if (typeof document === 'undefined' || navigation.page !== 'browse') return;
  for (const card of document.querySelectorAll<HTMLButtonElement>(selector + ' [data-explore-discovery-game]')) {
    const id = card.dataset.exploreDiscoveryGame;
    if (id !== game.id) continue;
    const current = exactGame(id, game.name);
    const edition = editionLabel(current);
    const label = card.querySelector<HTMLElement>('.ppExploreDiscoveryEdition');
    if (label && label.textContent !== edition) label.textContent = edition;
    card.setAttribute('aria-label', 'View ' + cardSummary(current, card.dataset.exploreDiscoveryReason));
  }
  if (identityRefreshQueued || catalogCanonicalId(game.id, game.name) === game.id) return;
  identityRefreshQueued = true;
  requestAnimationFrame(() => {
    identityRefreshQueued = false;
    const host = document.querySelector<HTMLElement>(selector);
    const bound = host && displayed.get(host);
    if (!host || !bound?.guard()) return;
    const offset = [...host.querySelectorAll<HTMLElement>('.ppExploreDiscoveryRail')].map(list => ({
      shelf: list.closest('section')?.getAttribute('aria-label'), scrollLeft: list.scrollLeft,
    }));
    const focused = host.contains(document.activeElement) && document.activeElement instanceof HTMLElement
      ? document.activeElement.dataset.exploreDiscoveryGame : undefined;
    renderRails(host, bound.data, bound.personalized, bound.loading, bound.guard);
    for (const list of host.querySelectorAll<HTMLElement>('.ppExploreDiscoveryRail')) {
      const old = offset.find(item => item.shelf === list.closest('section')?.getAttribute('aria-label'));
      if (old) list.scrollLeft = old.scrollLeft;
    }
    if (focused) {
      const id = catalogCanonicalId(focused);
      [...host.querySelectorAll<HTMLButtonElement>('[data-explore-discovery-game]')]
        .find(card => card.dataset.exploreDiscoveryGame === id)?.focus({ preventScroll: true });
    }
  });
});

function exploreRecommendations(personalized: boolean) {
  const favorites = new Set(personalized ? savedFavorites().map(favorite =>
    catalogCanonicalId(favoriteId(favorite), typeof favorite === 'string' ? undefined : favorite.name)) : []);
  const reviews = personalized ? reviewLibrary.library.map(review => ({
    id: catalogCanonicalId(gameKey(review), review.name), score: score(review),
  })) : [];
  const unavailable = new Set([...favorites, ...reviews.map(review => review.id)]);
  if (personalized) {
    const backlog = readPref<unknown>(backlogKey, []);
    if (Array.isArray(backlog)) for (const entry of backlog) {
      const id = typeof entry === 'string' ? entry : entry?.gameId || entry?.id;
      if (typeof id === 'string' && id) unavailable.add(catalogCanonicalId(id));
    }
    const tombstones = readPref<unknown>(deletedStatusKey, []);
    const deleted = new Set(Array.isArray(tombstones) ? tombstones : []);
    const rows = readPref<ActivityEvent[]>(eventsKey, []);
    if (Array.isArray(rows)) for (const event of rows) {
      if (!event || typeof event.name !== 'string' || deleted.has(savedActivityStatusId(event, gameKey))) continue;
      const status = friendGameStatus({ ...event, type: 'status' });
      if (status === 'Completed' || status === 'Stopped') unavailable.add(catalogCanonicalId(gameKey(event), event.name));
    }
  }
  const signature = recommendationSignature(favorites, reviews, unavailable);
  return recommendationCache.get(personalized && scope ? scope : null, signature, unavailable, id => {
    if (catalogCanonicalId(id) !== id) return undefined;
    return recommendationGame(id);
  }, () => {
    const pool = new Map<string, Game>();
    for (const game of [...searchableRecommendations, ...(catalog || [])]) {
      const id = catalogCanonicalId(game.id, game.name);
      const merged = recommendationGame(id);
      if (id === game.id || !pool.has(id)) pool.set(id, merged?.id === id ? merged : id === game.id ? game : { id, name: game.name });
    }
    return exactDiscoveryRecommendations([...pool.values()], favorites, reviews, unavailable);
  });
}

function discoveryRailContent(data: Rails, personalized: boolean, loading: boolean) {
  const ranked = data.rankVerifiedIdentities?.() ?? data;
  const suggested = exploreRecommendations(personalized);
  const toCards = (rows: RankedDiscoveryGame[]) => rows.map(({ id, name }) => ({ game: exactGame(id, name) }));
  const community = toCards(ranked.community);
  const friends = toCards(ranked.friends);
  const games = new Map([...community, ...friends, ...suggested.items]
    .map(({ game }) => [game.id, game]));
  const friendEmpty = personalized ? 'Not enough recent friend activity.' : 'Sign in to see what friends are playing.';
  const markup = rail('Popular on PlayPrint', community,
    data.unavailable ? 'Community activity unavailable.' : 'Not enough recent public activity.',
    undefined, loading) +
    rail('Popular with Friends', friends,
      (personalized || expectingFriendActivity()) && data.friendsUnavailable ? 'Friend activity unavailable.' : friendEmpty,
      undefined, loading && expectingFriendActivity()) +
    exploreButtons() +
    rail(suggested.personalized ? 'Games You Might Like' : 'Games to Discover',
      suggested.items, 'No games to suggest yet.',
      suggested.personalized ? 'Games You Might Like' : 'Games to Discover, general picks');
  return { markup, games };
}

function renderRails(host: HTMLElement, data: Rails, personalized: boolean, loading: boolean, guard: () => boolean) {
  displayed.set(host, { data, personalized, loading, guard });
  const { markup, games } = discoveryRailContent(data, personalized, loading);
  const focused = (document.activeElement as HTMLButtonElement | null)?.dataset.explore;
  const focusedCategory = focused && host.contains(document.activeElement);
  host.innerHTML = markup;
  if (focusedCategory) {
    [...host.querySelectorAll<HTMLButtonElement>('[data-explore]')]
      .find(button => button.dataset.explore === focused)?.focus({ preventScroll: true });
  }
  for (const list of host.querySelectorAll<HTMLElement>('.ppExploreDiscoveryRail:not(.ppExploreDiscoveryLoading)')) {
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
      pp654Open(exactGame(game.id, game.name));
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
  const host = document.querySelector<HTMLElement>(selector);
  if (!host || navigation.page !== 'browse') return;
  const key: DiscoveryKey = { signature: viewerSignature(), feed };
  const viewer = scope || undefined;
  const signedIn = !!viewer && viewer === session.uid && !session.guest;
  ensureDiscoveryContext(key);
  const previous = mounted.get(host);
  if (!refresh && previous?.revision === revision && sameContext(previous, key)) return;
  if (latestMount?.timeoutId !== undefined) clearTimeout(latestMount.timeoutId);
  const state: MountedDiscovery = { ...key, revision };
  latestMount = state;
  mounted.set(host, state);
  const bound = () => host.isConnected && navigation.page === 'browse' && mounted.get(host) === state;
  const guard = () => bound() && state.revision === revision && viewerSignature() === key.signature;
  const retained = cache && sameContext(cache, key) && cache.expires > Date.now() ? cache : undefined;
  if (retained) {
    renderRails(host, retained.data, signedIn, false, guard);
    if (!refresh && retained.refreshAt > Date.now()) return;
  } else {
    cache = undefined;
    renderRails(host, pendingRails(), signedIn, true, guard);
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
      renderRails(host, pendingRails(), signedIn, true, guard);
    }
  }, Math.max(0, retained.expires - Date.now()));
  void requestDiscovery(key, signedIn ? viewer : undefined).then(data => {
    if (state.timeoutId !== undefined) clearTimeout(state.timeoutId);
    if (!bound()) return;
    if (!guard()) { paintExploreDiscovery(feed); return; }
    renderRails(host, data ?? unavailable(), signedIn, false, guard);
  });
}

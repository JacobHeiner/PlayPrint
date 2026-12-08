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
type Card = { game: Game; reason?: string };
type Rails = { community: RankedDiscoveryGame[]; friends: RankedDiscoveryGame[]; unavailable: boolean };
const mounted = new WeakMap<HTMLElement, { key: string; feed?: CollectionReference; timeoutId?: ReturnType<typeof setTimeout> }>();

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

function rail(heading: string, description: string, cards: Card[], empty: string) {
  return `<section class="ppExploreDiscoveryShelf" aria-label="${esc(heading)}">
    <h3>${esc(heading)}</h3><p class="muted ppExploreDiscoveryNote">${esc(description)}</p>
    ${cards.length ? `<div class="pp662rail ppExploreDiscoveryRail" role="region" aria-label="${esc(heading)} game covers" tabindex="0">${cards.map(({ game, reason }) => {
      const cover = coverUrl(game.meta?.image) || coverUrl(game.cover);
      const edition = editionLabel(game);
      const summary = [game.name, edition, reason].filter(Boolean).join('. ');
      return `<button type="button" data-explore-discovery-game="${esc(game.id)}" aria-label="View ${esc(summary)}">
        <span class="pp654cover" data-cached-artwork aria-hidden="true"><span>${esc(game.name)}</span>
          ${cover ? pp666Image(game.id, game.name, cover) : ''}</span>
        <span class="ppExploreDiscoveryTitle" aria-hidden="true">${gameTitle(game.id, game.name)}</span>
        ${edition ? `<small class="muted ppExploreDiscoveryEdition" aria-hidden="true">${esc(edition)}</small>` : ''}
        ${reason ? `<small class="muted ppExploreDiscoveryReason" aria-hidden="true">${esc(reason)}</small>` : ''}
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
  const friendEmpty = personalized ? 'Not enough recent activity from people you follow yet.' : 'Sign in and follow people to see their recent games.';
  host.innerHTML = rail('Popular on PlayPrint', 'Public activity from the past 30 days.', community,
    loading ? 'Checking recent activity…' : data.unavailable ? 'Community activity is unavailable right now.' :
    'Not enough recent public activity to rank games yet.') +
    rail('Popular with Friends', 'Games people you follow played, completed, or reviewed in the past 30 days.', friends,
      loading && personalized ? 'Checking recent activity…' : friendEmpty) +
    rail(suggested.personalized ? 'Games You Might Like' : 'Games to Discover',
      suggested.personalized ? 'Based on your favorites and ratings.' : 'General picks, not personalized.',
      suggested.items, 'No games to suggest yet.') + (games.size ? pp653Credit() : '');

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

/** Fresh on each mount; no retained protected results across visits or accounts. */
export function paintExploreDiscovery(feed?: CollectionReference, refresh = false) {
  const host = document.querySelector<HTMLElement>(selector);
  if (!host || navigation.page !== 'browse') return;
  const viewer = scope || undefined;
  const signedIn = !!viewer && viewer === session.uid && !session.guest;
  const ready = signedIn && isInitialFollowGraphSettled();
  const following = ready ? [...socialState.following] : [];
  const signature = () => {
    const graph = signedIn && isInitialFollowGraphSettled() ? {
      following: [...socialState.following].sort(), followers: [...socialState.followers].sort(),
    } : null;
    return JSON.stringify([scope || null, session.uid, graph]);
  };
  const key = signature();
  const previous = mounted.get(host);
  if (!refresh && previous?.key === key && previous.feed === feed) return;
  if (previous?.timeoutId !== undefined) clearTimeout(previous.timeoutId);
  const state: NonNullable<ReturnType<typeof mounted.get>> = { key, feed };
  mounted.set(host, state);
  const guard = () => host.isConnected && navigation.page === 'browse' && mounted.get(host) === state &&
    (scope || undefined) === viewer && signature() === key;
  const relation = (uid: string) => guard() && ready && socialState.following.has(uid)
    ? socialState.followers.has(uid) ? 'mutual' : 'followed' : null;
  const empty = { community: [], friends: [], unavailable: false };
  renderRails(host, empty, signedIn, true, guard);
  let running = true;
  const expire = state.timeoutId = setTimeout(() => {
    if (!guard()) return;
    running = false;
    renderRails(host, { ...empty, unavailable: true }, signedIn, false, guard);
  }, timeout);
  if (!feed || !fs) return;
  void loadExploreDiscovery(fs, feed, {
    active: () => running && guard(), viewer: signedIn ? viewer : undefined, friends: following, relation,
  }).then(data => {
    if (running && guard()) renderRails(host, data, signedIn, false, guard);
  }).catch(() => {
    if (running && guard()) renderRails(host, { ...empty, unavailable: true }, signedIn, false, guard);
  }).finally(() => clearTimeout(expire));
}

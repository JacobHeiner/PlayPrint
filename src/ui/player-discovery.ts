import { discoveryCacheMs, discoveryFailureMs, discoveryDisplayLimit, discoveryPageSize, discoveryPivot, eligibleDiscoveryPlayers, publicDiscoveryPlayer, type DiscoveryPlayer } from '../domain/player-discovery.js';
import { fs, profiles, socialState, playerDiscoveryGraph, pp651Avatar } from '../services/profiles.js';
import { session } from '../services/runtime.js';
import { pp64svg } from './icons.js';
import { esc } from './dom.js';

const reviewIcon = pp64svg('M4 20l4-1L20 7l-3-3L5 16z');

type PlayerDiscoveryCache = {
  owner: string;
  until: number;
  rows: DiscoveryPlayer[];
  failure: boolean;
  pending?: Promise<void>;
};
let playerDiscoveryCache: PlayerDiscoveryCache | undefined;

export type PlayerDiscoveryResult = { state: 'connecting' | 'unavailable' | 'ready'; rows: DiscoveryPlayer[] };

export async function loadPlayerDiscovery(): Promise<PlayerDiscoveryResult> {
  const uid = session.uid;
  const owner = JSON.stringify([uid, session.guest]);
  const empty: PlayerDiscoveryResult = { state: 'connecting', rows: [] };
  const status = playerDiscoveryGraph();
  if (status !== 'ready') return { state: status, rows: [] };
  let cache = playerDiscoveryCache;
  if (!cache || cache.owner !== owner || (!cache.pending && cache.until <= Date.now())) {
    cache = { owner, until: 0, rows: [], failure: false };
    const work = cache;
    playerDiscoveryCache = work;
    const pivot = discoveryPivot(owner, Date.now());
    work.pending = (async () => {
      try {
        const order = fs.orderBy('searchName');
        const max = fs.limit(discoveryPageSize);
        const read = async (wrap: boolean) => {
          const snapshot = await fs.getDocsFromServer(fs.query(profiles, order, wrap ? fs.endBefore(pivot) : fs.startAt(pivot), max));
          for (const doc of snapshot.docs) {
            const row = publicDiscoveryPlayer(doc.id, doc.data());
            if (row) work.rows.push(row);
          }
        };
        await read(false);
        if (work === playerDiscoveryCache && uid === session.uid &&
          eligibleDiscoveryPlayers(work.rows, uid, socialState.following).length < discoveryDisplayLimit)
          await read(true);
        work.until = Date.now() + discoveryCacheMs;
      } catch {
        work.failure = !work.rows.length;
        work.until = Date.now() + discoveryFailureMs;
      } finally { work.pending = undefined; }
    })();
  }
  await cache.pending;
  if (uid !== session.uid || cache !== playerDiscoveryCache || playerDiscoveryGraph() !== 'ready') return empty;
  return cache.failure ? { state: 'unavailable', rows: [] }
    : { state: 'ready', rows: eligibleDiscoveryPlayers(cache.rows, uid, socialState.following) };
}

export async function playerDiscoveryMarkup() {
  const result = await loadPlayerDiscovery();
  return (result.state === 'ready' ?
      (result.rows.length ? '<ul class="ppPlayerDiscoveryList">' + result.rows.map(({id, profile, reviews}) => {
        const count = reviews === undefined ? '' : `<span class="ppPlayerReviewCount" title="${reviews} ${reviews === 1 ? 'review' : 'reviews'}" aria-label="${reviews} ${reviews === 1 ? 'review' : 'reviews'}">${reviewIcon}${reviews} ${reviews === 1 ? 'review' : 'reviews'}</span>`;
        return `<li class="ppPlayerDiscoveryCard pp651row" data-discover-player="${esc(id)}"><button type="button" class="ppPlayerDiscoveryIdentity" data-651open="${esc(id)}">${pp651Avatar(profile)}<strong>${esc(profile.displayName || 'Player')}</strong></button><button type="button" class="pp651follow" data-651follow="${esc(id)}">Follow</button>${profile.bio ? `<p>${esc(profile.bio)}</p>` : ''}${count}</li>`;
      }).join('') + '</ul>' : '<p class="muted">No new players in this selection. You can still search by username.</p>') :
      result.state === 'unavailable' ?
        '<p class="muted" role="status">Couldn’t load player suggestions. You can still search by username.</p>' :
        '<p class="muted" role="status">Finding players…</p>');
}

import { eligibleRelease } from '../domain/search.js';
interface SearchResult {
  id: number;
  name: string;
  cover?: { image_id: string };
  first_release_date?: number;
  involved_companies?: { developer: boolean; company?: { name: string } }[];
  genres?: { name: string }[];
  platforms?: { name: string }[];
  summary?: string;
  releaseLabel?: string;
  game_type?: { type: string };
  category?: number;
  version_parent?: number;
  parent_game?: number;
}

import type { Game, GameMetadata } from '../domain/models.js';
import { readPref, writePref } from './preferences.js';

export let catalog: Game[];

export let demoGames: string[];

export let pp653Meta: Map<string, GameMetadata | undefined>;

let pp660Cache: Map<string, SearchResult[]>;

export function pp660Restore() {
  for (const x of readPref<Game[]>('playprint.igdbCatalog', []) || []) {
    if (!x.id?.startsWith('igdb:') || !eligibleRelease(x.meta?.label || '', x.name)) continue;
    pp660Register(x);
  }
}

export function pp660Register(x: Game) {
  let old = catalog.find((y) => y.id === x.id);
  if (old) Object.assign(old, x);
  else {
    catalog.push(x);
    demoGames.push(x.name);
  }
  pp653Meta.set(x.id, x.meta);
  if (!pp653Meta.has(canonical(x.name))) pp653Meta.set(canonical(x.name), x.meta);
  return old || x;
}

export function pp660Save() {
  writePref(
    'playprint.igdbCatalog',
    catalog
      .filter((x) => x.id.startsWith('igdb:'))
      .map((x) => ({ ...x, meta: pp653Meta.get(x.id) || x.meta }))
      .slice(-500),
  );
}

export const canonical = (n: string) =>
  n
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/^the legend of zelda: /, '');

export function gameFor(n: string) {
  return catalog.find((x) => x.id === n) || catalog.find((x) => canonical(x.name) === canonical(n));
}

export function gameKey(x: Pick<Game, 'name'> & { gameId?: string }) {
  return x.gameId || gameFor(x.name)?.id || 'custom:' + canonical(x.name);
}

export function loadGameCatalog() {
  catalog = [
    { id: 'game-01', name: 'The Legend of Zelda: Ocarina of Time' },
    { id: 'game-02', name: 'The Legend of Zelda: Twilight Princess' },
    { id: 'game-03', name: 'The Legend of Zelda: Majora’s Mask' },
    { id: 'game-04', name: 'The Legend of Zelda: Breath of the Wild' },
    { id: 'game-05', name: 'The Legend of Zelda: Tears of the Kingdom' },
    { id: 'game-06', name: 'Red Dead Redemption 2' },
    { id: 'game-07', name: 'Halo 2' },
    { id: 'game-08', name: 'Halo 3' },
    { id: 'game-09', name: 'Halo 5' },
    { id: 'game-10', name: 'Halo Infinite' },
    { id: 'game-11', name: 'Tinykin' },
    { id: 'game-12', name: 'Valorant' },
    { id: 'game-13', name: 'Jackbox Games' },
    { id: 'game-14', name: 'Boomerang Fu' },
    { id: 'game-15', name: 'Lethal Company' },
    { id: 'game-16', name: 'Helldivers 2' },
    { id: 'game-17', name: 'A Hat in Time' },
    { id: 'game-18', name: 'Fortnite' },
    { id: 'game-19', name: 'Super Mario 64' },
    { id: 'game-20', name: 'Super Mario Odyssey' },
  ];
  for (const item of readPref<Game[]>('playprint.customGames', [])) {
    if (item?.id && item?.name && !catalog.some((g) => g.id === item.id)) catalog.push(item);
  }
  demoGames = catalog.map((x) => x.name);
  pp653Meta = new Map();
  pp660Cache = new Map();
}

export async function fetchGameMatches(q: string, key: string) {
  let rows = pp660Cache.get(key);
  if (!rows) {
    const res = await fetch('https://playprint-api.jaheiner18.workers.dev/search?q=' + encodeURIComponent(q));
    if (!res.ok) throw Error('search');
    rows = await res.json();
    if (!Array.isArray(rows)) throw Error('response');
    if (rows.length) pp660Cache.set(key, rows);
    if (pp660Cache.size > 100) pp660Cache.delete(pp660Cache.keys().next().value!);
  }
  return rows;
}

export function mapGameMatches(rows: SearchResult[]): Game[] {
  const games = rows
    .filter((x) => Number.isInteger(x.id) && typeof x.name === 'string' && !x.version_parent && (!x.parent_game || x.category === 8 || x.category === 9 || /^(remake|remaster)$/i.test(x.game_type?.type || x.releaseLabel || '')) && (typeof x.category !== 'number' || [0, 8, 9].includes(x.category)) && eligibleRelease(x.game_type?.type || x.releaseLabel || (x.category === 0 ? 'Main Game' : x.category === 8 ? 'Remake' : x.category === 9 ? 'Remaster' : ''), x.name))
    .map((x) => {
      const cover = /^[a-zA-Z0-9]+$/.test(x.cover?.image_id || '')
        ? 'https://images.igdb.com/igdb/image/upload/t_cover_big/' + x.cover?.image_id + '.jpg'
        : '';
      return {
        id: 'igdb:' + x.id,
        name: x.name,
        cover,
        meta: {
          image: cover,
          released: x.first_release_date
            ? new Date(x.first_release_date * 1000).toISOString().slice(0, 10)
            : '',
          developers: (x.involved_companies || [])
            .filter((y) => y.developer)
            .map((y) => y.company?.name)
            .filter(Boolean),
          genres: (x.genres || []).map((y) => y.name),
          platforms: (x.platforms || []).map((y) => y.name),
          summary: x.summary || '',
          label: x.game_type?.type || x.releaseLabel || (x.category === 0 ? 'Main Game' : x.category === 8 ? 'Remake' : x.category === 9 ? 'Remaster' : ''),
        },
      };
    });
  const names = new Set();
  const unique = games.filter((x) => {
    const k = x.id;
    if (names.has(k)) return false;
    names.add(k);
    return true;
  });
  return unique;
}

// Diagnostic compiler parity test.

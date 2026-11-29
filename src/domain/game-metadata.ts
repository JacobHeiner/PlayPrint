import type { Game, GameMetadata } from './models.js';

export const IGDB_CATALOG_KEY = 'playprint.igdbCatalog';

export function igdbId(id: string) {
  const match = /^igdb:([1-9]\d*)$/.exec(id);
  const value = Number(match?.[1]);
  return Number.isSafeInteger(value) ? value : undefined;
}

export function validTitle(name: unknown, id: string): name is string {
  return typeof name === 'string' && Boolean(name.trim()) && name.trim() !== id &&
    !/^(?:igdb:\s*\d+|\d+)$/i.test(name.trim());
}

export function coverUrl(value: unknown) {
  return typeof value === 'string' && /^https:\/\/images\.igdb\.com\//.test(value) ? value : '';
}

function populated(value: unknown) {
  if (Array.isArray(value)) return value.some(populated);
  if (typeof value === 'string') return Boolean(value.trim());
  return value != null;
}

export function mergeGameMetadata(current: Game, incoming: Game): Game {
  if (current.id !== incoming.id) return current;
  const meta: GameMetadata = { ...incoming.meta, ...current.meta };
  for (const [key, value] of Object.entries(incoming.meta || {})) {
    if (!populated(current.meta?.[key]) && populated(value)) meta[key] = value;
  }
  const image = coverUrl(current.meta?.image) || coverUrl(current.cover) ||
    coverUrl(incoming.meta?.image) || coverUrl(incoming.cover);
  if (image) meta.image = image;
  return {
    ...incoming,
    ...current,
    name: validTitle(current.name, current.id) ? current.name : validTitle(incoming.name, current.id) ? incoming.name : current.name || current.id,
    cover: image || current.cover || incoming.cover,
    meta,
  };
}

export function needsGameMetadata(game: Game) {
  const m = game.meta;
  return !validTitle(game.name, game.id) || !(coverUrl(m?.image) || coverUrl(game.cover)) ||
    [m?.released, m?.developers, m?.genres, m?.platforms, m?.summary, m?.label].some(x => !populated(x));
}

export function mergeCatalogPreferences(current: string | null, incoming: string | null) {
  const games = new Map<string, Game>();
  for (const value of [current, incoming]) {
    let rows: unknown;
    try {
      rows = JSON.parse(value ?? '[]');
    } catch {
      continue;
    }
    if (!Array.isArray(rows)) continue;
    for (const game of rows) {
      if (!game || typeof game.id !== 'string' || igdbId(game.id) === undefined) continue;
      const old = games.get(game.id);
      games.set(game.id, old ? mergeGameMetadata(old, game) : game);
    }
  }
  return JSON.stringify([...games.values()]);
}

export const favoriteLimit = 8;

export type Favorite = string | { id: string; cover: string; name?: string };
export type FavoriteSlot = Favorite | null;

export function favoriteId(favorite: Favorite) {
  return typeof favorite === 'string' ? favorite : favorite.id;
}

export function favoriteCoverUrl(value: unknown) {
  if (typeof value !== 'string' || value.length > 2000) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function normalizeFavorites(value: unknown): Favorite[] {
  if (!Array.isArray(value)) return [];
  const favorites = new Map<string, Favorite>();
  for (const item of value) {
    const id = typeof item === 'string' ? item : item?.id;
    if (typeof id !== 'string' || !id.trim() || favorites.has(id)) continue;
    const cover = favoriteCoverUrl(item?.cover);
    const name = typeof item?.name === 'string' ? item.name.slice(0, 200) : '';
    favorites.set(id, cover ? { id, cover, ...(name ? { name } : {}) } : id);
    if (favorites.size === favoriteLimit) break;
  }
  return [...favorites.values()];
}

export function moveFavorite(slots: readonly FavoriteSlot[], from: number, to: number): FavoriteSlot[] {
  const next = [...slots];
  if (from === to || !next[from] || to < 0 || to >= next.length) return next;
  if (next[to] === null) {
    [next[from], next[to]] = [next[to], next[from]];
  } else {
    next.splice(to, 0, next.splice(from, 1)[0]);
  }
  return next;
}

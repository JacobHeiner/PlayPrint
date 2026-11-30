import type { ActivityPost, Game } from './models.js';
import { normalizeSearch } from './search.js';

const zelda = 'the legend of zelda: ';
const shortTitle = (name: string) => name.trim().replace(/^(?:the legend of zelda|zelda):\s*/i, '');

export function sameGameTitle(a: string, b: string) {
  const title = normalizeSearch(shortTitle(a));
  return title !== '' && title === normalizeSearch(shortTitle(b));
}

export function reviewGameIds(game: Game, catalog: readonly Game[], canonical: (name: string) => string) {
  const matches = catalog.filter(candidate => sameGameTitle(candidate.name, game.name));
  const authoritative = new Set(matches.filter(candidate => candidate.id.startsWith('igdb:')).map(candidate => candidate.id));
  if (game.id.startsWith('igdb:')) authoritative.add(game.id);
  if (authoritative.size > 1) return [game.id]; // A title alone cannot disambiguate identical editions.
  const ids = new Set([game.id, ...matches.map(candidate => candidate.id)]);
  for (const name of [game.name, ...matches.map(candidate => candidate.name)]) {
    ids.add('custom:' + canonical(name));
    const short = shortTitle(name);
    if (short !== name.trim()) {
      const suffix = canonical(short);
      ids.add('custom:' + suffix);
      ids.add('custom:' + zelda + suffix);
      ids.add('custom:zelda: ' + suffix);
    }
  }
  return [...ids];
}

export function scoreHistory(posts: ActivityPost[]) {
  let total = 0;
  return [...posts].sort((a, b) => a.time - b.time || (a.postId ?? '').localeCompare(b.postId ?? ''))
    .map((post, i) => ({ time: post.time, average: (total += post.score!) / (i + 1) }));
}

export type SearchCategory = 'Games' | 'Users';
type SearchHistory = Record<SearchCategory, string[]>;
type HistoryStorage = Pick<Storage, 'getItem' | 'setItem'>;
const limit = 10;

export function searchHistoryQuery(value: unknown) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 160) : '';
}

function keyFor(uid: string) { return 'playprint.searchHistory.v1:' + encodeURIComponent(uid); }
function identity(value: string) { return value.normalize('NFKC').toLowerCase(); }
const empty = (): SearchHistory => ({ Games: [], Users: [] });

function sanitize(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const found = new Set<string>();
  return value.flatMap(item => {
    const term = searchHistoryQuery(item), key = identity(term);
    if (term.length < 2 || found.has(key)) return [];
    found.add(key);
    return [term];
  }).slice(0, limit);
}

export function createSearchHistory(storage: () => HistoryStorage | undefined) {
  // Guest history stays in memory, so a shared browser begins guest sessions blank.
  let guest = empty();
  function read(uid: string | null): SearchHistory {
    if (!uid) return guest;
    try {
      const data = JSON.parse(storage()?.getItem(keyFor(uid)) ?? 'null');
      return { Games: sanitize(data?.Games), Users: sanitize(data?.Users) };
    } catch { return empty(); }
  }
  function change(uid: string | null, category: SearchCategory, fn: (rows: string[]) => string[]) {
    const state = read(uid);
    const next = { ...state, [category]: sanitize(fn(state[category])) };
    if (!uid) { guest = next; return; }
    try { storage()?.setItem(keyFor(uid), JSON.stringify(next)); } catch { /* local storage may be unavailable */ }
  }
  return {
    list: (uid: string | null, category: SearchCategory) => [...read(uid)[category]],
    remember: (uid: string | null, category: SearchCategory, value: string) => {
      const query = searchHistoryQuery(value);
      if (query.length >= 2) change(uid, category, rows => [query, ...rows]);
    },
    remove: (uid: string | null, category: SearchCategory, value: string) =>
      change(uid, category, rows => rows.filter(row => identity(row) !== identity(value))),
    clear: (uid: string | null, category: SearchCategory) => change(uid, category, () => []),
    resetGuest: () => { guest = empty(); },
  };
}

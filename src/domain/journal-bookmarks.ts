export const journalBookmarksKey = 'playprint.journalBookmarks.v1';
export const journalBookmarkBytes = 780_000;

type Choice = { saved: boolean; at: number };
type Bookmarks = Record<string, Choice>;
type Entry = { id?: string; gameId: string; time: number; status?: string };

export function journalBookmarkId(entry: Entry, statusId?: string) {
  if (entry.status) return statusId ? 's:' + statusId : undefined;
  // Existing written entries are edited by game and original timestamp.
  // Keep using that pair so a rename, recolor, or old client cannot strand the bookmark.
  return entry.gameId && Number.isFinite(entry.time) ? 'j:' + JSON.stringify([entry.gameId, entry.time]) : undefined;
}

function validKey(key: string) {
  return (key.startsWith('s:') || key.startsWith('j:')) && key.length > 2 && key.length <= 1024;
}

export function journalBookmarks(raw: unknown): Bookmarks {
  const result: Bookmarks = Object.create(null);
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (validKey(key) && value && typeof value === 'object' && typeof value.saved === 'boolean' &&
          Number.isSafeInteger(value.at) && value.at >= 0 && value.at < Number.MAX_SAFE_INTEGER)
        result[key] = { saved: value.saved, at: value.at };
    }
  }
  return result;
}

export function setJournalBookmark(raw: unknown, id: string, saved: boolean, now: number) {
  const next = journalBookmarks(raw);
  if (!validKey(id) || !Number.isSafeInteger(now) || now < 0 || now >= Number.MAX_SAFE_INTEGER - 1) return;
  const at = Math.max(now, (next[id]?.at ?? -1) + 1);
  if (at >= Number.MAX_SAFE_INTEGER) return;
  next[id] = { saved, at };
  if (new TextEncoder().encode(JSON.stringify(next)).length <= journalBookmarkBytes) return next;
}

export function mergeJournalBookmarks(remote: string | null, local: string | null) {
  const parse = (raw: string | null) => {
    try { return journalBookmarks(JSON.parse(raw ?? '{}')); } catch { return journalBookmarks(null); }
  };
  const a = parse(remote), b = parse(local);
  return JSON.stringify(Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map(key => {
    const x = a[key], y = b[key];
    const keep = !x ? y : !y ? x : x.at !== y.at ? (x.at > y.at ? x : y) : (x.saved ? y : x);
    return [key, keep];
  })));
}
